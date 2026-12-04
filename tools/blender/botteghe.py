# =====================================================================
#  GLI INTERNI DELLA FORGIA E DELLA SARTORIA, costruiti da codice
#  (run.sh tools/blender/botteghe.py public/models/piazza)
#  Ogni GLB è in coordinate della bottega (come S.grp in world.js):
#  origine al centro del pavimento, y in alto, porta e finestre verso +z.
#  I pezzi stanno dove stavano i vecchi in world.js buildShops.
#  Le stoffe hanno materiali stoffa_<tessuto>_<colore> con le UV in metri
#  di stoffa: nel gioco diventano tessuto vero (stoffa.js).
#  Le pareti sono solo la pelle interna (15 cm): la metà esterna dei muri,
#  il tetto e le finestre viste da fuori sono del guscio (piazza.py).
#  Accanto a ogni GLB: <bottega>_stanza.webp, l'atlante della stanza per
#  le finestre (common.render_room_atlas).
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

SW, SD, SH, ST = 8.0, 7.0, 3.8, 0.3          # world.js buildShops
DOOR, DOORH = 1.7, 2.55
SKIN = 0.15                                   # spessore della pelle interna dei muri
IN_X, IN_Z = SW / 2 - ST, SD / 2 - ST         # facce interne dei muri: x ±3,7, z ±3,2
WIN_X, WIN_Y, WIN = 2.6, 1.9, 0.9             # finestre sul lato della porta
TIERS = [('splendida', 1024, 512, 512), ('leggera', 512, 256, 256)]   # texture, maschere, riquadro dell'atlante


# --- MATERIALI -------------------------------------------------------
_mats = {}


def mat(name, make):
    if name not in _mats:
        _mats[name] = make()
    return _mats[name]


def lin(h):
    return tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4))


def stoffa(kind, hexcol):
    """Un materiale stoffa_<tessuto>_<colore>: nel gioco lo sostituisce stoffa.js."""
    rough = {'lino': 0.9, 'cotone': 0.86, 'lana': 0.96, 'velluto': 0.8, 'cuoio': 0.62}[kind]

    def make():
        m = plain(f'stoffa_{kind}_{hexcol}', lin(hexcol), rough)
        b = m.node_tree.nodes.get('Principled BSDF')
        b.inputs['Sheen Weight'].default_value = 0.0 if kind == 'cuoio' else 0.6
        return m
    return mat(f'stoffa_{kind}_{hexcol}', make)


def darkened(name, tex, res, k):
    """Un materiale scansionato con il colore scurito di k (la fuliggine della forgia)."""
    import numpy as np

    def make():
        m = C.pbr_material(name, tex, res)
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and n.image.colorspace_settings.name != 'Non-Color':
                src = n.image
                img = bpy.data.images.new(f'{name}_diff', src.size[0], src.size[1])
                px = np.array(src.pixels[:], dtype=np.float32)
                px[0::4] *= k; px[1::4] *= k * 0.97; px[2::4] *= k * 0.95
                img.pixels[:] = px
                n.image = img
        return m
    return mat(name, make)


class Mats:
    """I materiali di un oggetto, nell'ordine degli indici delle facce."""
    def __init__(self):
        self.list = []

    def __call__(self, m):
        if m not in self.list:
            self.list.append(m)
        return self.list.index(m)


# --- FORME ------------------------------------------------------------
def lathe(prof, seg=24, uscale=0.2, cap=True):
    """Un solido di rotazione attorno a Y: prof = [(y, r), ...] dal basso. UV: u lungo la circonferenza (m), v = y."""
    t = bmesh.new()
    uv = t.loops.layers.uv.new()
    rings = [[t.verts.new((math.cos(2 * math.pi * j / seg) * r, y, math.sin(2 * math.pi * j / seg) * r)) for j in range(seg)] for y, r in prof]
    for i in range(len(rings) - 1):
        for j in range(seg):
            j2 = (j + 1) % seg
            f = t.faces.new([rings[i][j], rings[i + 1][j], rings[i + 1][j2], rings[i][j2]])
            f.smooth = True
            for l, (jj, ii) in zip(f.loops, [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]):
                l[uv].uv = (jj / seg * 2 * math.pi * uscale, prof[ii][0])
    if cap:
        for ring, rev in ((rings[0], False), (rings[-1], True)):
            f = t.faces.new(list(reversed(ring)) if rev else ring)
            for l in f.loops:
                l[uv].uv = (l.vert.co.x + 0.5, l.vert.co.z + 0.5)
    return t


def sheet(ns, nd, srange, drop, amp, lam, phase, top=lambda s: (0.0, 0.0), thick=0.003):
    """Una stoffa appesa: righe orizzontali le cui pieghe vengono dall'angolo della tangente
    (skill 3d-cloth-material, regola 1), così la lunghezza lungo la riga è la coordinata s
    e la trama non si stira. UV = (s, d) in metri. srange(d) -> (s0, s1); top(s) -> (y, z) del bordo alto."""
    t = bmesh.new()
    uv = t.loops.layers.uv.new()

    def alpha(sig, a):
        v = a * (math.sin(2 * math.pi * sig / lam + phase) + 0.16 * math.sin(4 * math.pi * sig / lam + 0.8 + phase))
        return max(-1.3, min(1.3, v))

    grid = []
    for i in range(nd + 1):
        d = drop * i / nd
        a = amp * (d / drop) ** 0.8
        s0, s1 = srange(d)
        row = []
        for j in range(ns + 1):
            s = s0 + (s1 - s0) * j / ns
            n = max(1, int(abs(s) / 0.01)); ds = s / n
            x = z = 0.0
            for k in range(n):
                al = alpha((k + 0.5) * ds, a)
                x += math.cos(al) * ds; z += math.sin(al) * ds
            yt, zt = top(s)
            row.append((t.verts.new((x, yt - d, zt + z)), (s, d)))
        grid.append(row)
    for i in range(nd):
        for j in range(ns):
            q = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]
            f = t.faces.new([v for v, _ in q])
            f.smooth = True
            for l, (_, c) in zip(f.loops, q):
                l[uv].uv = c
    if thick > 0:
        t.normal_update()   # senza normali il guscio nasce sopra la stoffa
        bmesh.ops.solidify(t, geom=t.faces[:], thickness=thick)
    return t


def frustum(b0, b1, y0, y1, c0, c1, tile=2.0):
    """Un tronco di piramide (la cappa): rettangolo b0 = (w, d) a y0 centrato in c0 = (x, z), b1 a y1 in c1."""
    t = bmesh.new()
    uv = t.loops.layers.uv.new()
    def ring(b, y, c):
        return [t.verts.new((c[0] + sx * b[0] / 2, y, c[1] + sz * b[1] / 2)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    lo, hi = ring(b0, y0, c0), ring(b1, y1, c1)
    for j in range(4):
        j2 = (j + 1) % 4
        f = t.faces.new([lo[j], lo[j2], hi[j2], hi[j]])
        for l in f.loops:
            p = l.vert.co
            l[uv].uv = ((p.x if j % 2 == 0 else p.z) / tile, p.y / tile)
    return t


# --- LA STANZA: pelle dei muri, finestre, pavimento, soffitto ----------
def pareti(wall, glass, lead, wood):
    m = Mesh(); k = Mats()
    w = k(wall)
    def piece(x0, x1, y0, y1, z0, z1):
        m.add(box((x1 - x0, y1 - y0, z1 - z0), tile=2.0, long_axis=1, bevel=0.01), w, M=at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    piece(-IN_X, IN_X, 0, SH, -IN_Z - SKIN, -IN_Z)                        # fondo
    for s in (-1, 1):
        x0, x1 = sorted((s * IN_X, s * (IN_X + SKIN)))
        piece(x0, x1, 0, SH, -IN_Z - SKIN, IN_Z + SKIN)                    # fianchi
        # lato della porta, con la finestra
        a, b = sorted((s * IN_X, s * (WIN_X + WIN / 2)))
        piece(a, b, 0, SH, IN_Z, IN_Z + SKIN)
        a, b = sorted((s * (WIN_X + WIN / 2), s * (WIN_X - WIN / 2)))
        piece(a, b, 0, WIN_Y - WIN / 2, IN_Z, IN_Z + SKIN)
        piece(a, b, WIN_Y + WIN / 2, SH, IN_Z, IN_Z + SKIN)
        a, b = sorted((s * (WIN_X - WIN / 2), s * DOOR / 2))
        piece(a, b, 0, SH, IN_Z, IN_Z + SKIN)
    piece(-DOOR / 2, DOOR / 2, DOORH, SH, IN_Z, IN_Z + SKIN)               # sopra la porta
    # le finestre: telaio, vetro piombato a riquadri
    g, l, wd = k(glass), k(lead), k(wood)
    zc = IN_Z + SKIN + 0.02
    for s in (-1, 1):
        x = s * WIN_X
        m.add(box((WIN, WIN, 0.006), tile=1.0, bevel=0), g, M=at(x, WIN_Y, zc))
        for i in (-1, 0, 1):
            m.add(box((WIN, 0.014, 0.02), tile=1.0, bevel=0.002), l, M=at(x, WIN_Y + i * WIN / 4, zc))
            m.add(box((0.014, WIN, 0.02), tile=1.0, bevel=0.002), l, M=at(x + i * WIN / 4, WIN_Y, zc))
        for dy in (-1, 1):
            m.add(box((WIN + 0.1, 0.06, 0.08), tile=1.0, bevel=0.006), wd, M=at(x, WIN_Y + dy * (WIN / 2 + 0.01), zc))
            m.add(box((0.06, WIN, 0.08), tile=1.0, bevel=0.006), wd, M=at(x + dy * (WIN / 2 + 0.01), WIN_Y, zc))
        m.add(box((WIN + 0.16, 0.05, 0.2), tile=1.0, bevel=0.01), wd, M=at(x, WIN_Y - WIN / 2 - 0.04, IN_Z + 0.04))   # davanzale
    return m.obj('pareti_interne', k.list)


def pavimento(floor, tile):
    m = Mesh()
    m.add(box((2 * IN_X, 0.1, 2 * IN_Z), tile=tile, bevel=0, long_axis=0), 0, M=at(0, -0.01, 0))
    m.add(box((DOOR, 0.1, ST), tile=tile, bevel=0.01, long_axis=0), 0, M=at(0, -0.01, IN_Z + ST / 2))   # soglia
    return m.obj('pavimento', [floor])


def soffitto(wood, R):
    m = Mesh()
    for i in range(16):                                                  # assi del soffitto, lungo x
        z = -IN_Z + (i + 0.5) * 2 * IN_Z / 16
        m.add(box((2 * IN_X, 0.035, 2 * IN_Z / 16 - 0.004), tile=2.0, col=(R.randrange(7), 7), voff=(0, R.random()), bevel=0.004, long_axis=0), 0, M=at(0, SH + 0.018, z))
    for bz in (-2.0, 0.0, 2.0):                                          # tre travi, come prima
        m.add(box((2 * IN_X, 0.24, 0.22), tile=1.5, voff=(R.random(), 0), bevel=0.012, long_axis=0), 0, M=at(0, SH - 0.12, bz))
    for s in (-1, 1):                                                    # dormienti sui fianchi
        m.add(box((0.16, 0.16, 2 * IN_Z), tile=1.5, bevel=0.01, long_axis=2), 0, M=at(s * (IN_X - 0.08), SH - 0.08, 0))
    return m.obj('soffitto', [wood])


# --- LA FORGIA ----------------------------------------------------------
def focolare(brick, iron, wood, coal, ember, ash, R):
    m = Mesh(); k = Mats()
    b, fe, co, em, cn = k(brick), k(iron), k(coal), k(ember), k(ash)
    cx, cz = -2.2, -2.75
    m.add(box((2.4, 1.1, 1.3), tile=2.0, long_axis=1, bevel=0.02), b, M=at(cx, 0.55, cz))                # la base
    m.add(box((1.3, 0.42, 0.06), tile=1.0, bevel=0.01), cn, M=at(cx, 0.5, -2.08))                       # la bocca della cenere
    m.add(box((1.6, 0.08, 0.1), tile=1.0, long_axis=0, bevel=0.01), fe, M=at(cx, 0.75, -2.07))          # la piattabanda di ferro
    for s in (-1, 1):                                                                                   # il bordo del crogiolo
        m.add(box((1.7, 0.12, 0.12), tile=2.0, long_axis=0, bevel=0.015), b, M=at(cx, 1.16, cz + s * 0.52))
        m.add(box((0.12, 0.12, 0.92), tile=2.0, long_axis=2, bevel=0.015), b, M=at(cx + s * 0.79, 1.16, cz))
    m.add(box((1.46, 0.04, 0.92), tile=1.0, bevel=0), co, M=at(cx, 1.12, cz))                           # il letto di carbone
    for i in range(70):                                                                                 # i pezzi: braci in mezzo, carbone ai bordi
        x, z = R.uniform(-0.68, 0.68), R.uniform(-0.42, 0.42)
        hot = (x / 0.7) ** 2 + (z / 0.42) ** 2 < 0.45 and R.random() < 0.75
        r = R.uniform(0.03, 0.06)
        m.add(rock(r, flat=0.6, seed=i * 3.1, tile=0.3, sub=1), em if hot else co, M=at(cx + x, 1.15 + r * 0.2, cz + z, ry=R.random() * 6))
    # la cappa che raccoglie il fumo, poi il comignolo fino al soffitto
    m.add(frustum((2.5, 1.4), (1.3, 0.9), 2.0, 2.95, (cx, -2.7), (cx, -3.0)), b)
    m.add(box((2.6, 0.12, 1.5), tile=2.0, long_axis=0, bevel=0.02), b, M=at(cx, 1.96, -2.68))
    m.add(box((1.3, SH - 2.95, 0.9), tile=2.0, long_axis=1, bevel=0.01), b, M=at(cx, 2.95 + (SH - 2.95) / 2, -3.0))
    for s in (-1, 1):                                                                                   # le staffe di ferro
        m.add(tube([(cx + s * 1.2, 1.9, -IN_Z), (cx + s * 1.2, 1.9, -2.2), (cx + s * 1.2, 1.4, -IN_Z)], 0.015, seg=6), fe)
    return m.obj('focolare', k.list)


def incudine(iron, steel, wood):
    m = Mesh(); k = Mats()
    fe, ac, wd = k(iron), k(steel), k(wood)
    m.add(cyl(0.25, 0.22, 0.43, seg=20, tile=0.8, rough=0.05, seed=4), wd, M=at(0.8, 0, -0.35))      # il ceppo
    A = lambda x, y, z, **r: at(0.8, 0, -0.35, ry=math.pi / 2) @ at(x, y, z, **r)
    m.add(box((0.46, 0.08, 0.34), tile=0.5, bevel=0.012), fe, M=A(0, 0.47, 0))
    m.add(box((0.26, 0.1, 0.16), tile=0.5, bevel=0.02), fe, M=A(0, 0.555, 0))
    m.add(box((0.72, 0.11, 0.24), tile=0.5, bevel=0.015), fe, M=A(0, 0.655, 0))
    m.add(box((0.64, 0.012, 0.22), tile=0.5, bevel=0.003), ac, M=A(-0.02, 0.712, 0))
    m.add(cyl(0.095, 0.008, 0.34, seg=14, tile=0.5), fe, smooth=True, M=A(0.36, 0.66, 0, rz=-math.pi / 2))   # il corno
    m.add(box((0.16, 0.08, 0.18), tile=0.5, bevel=0.012), fe, M=A(-0.43, 0.67, 0))                   # il tallone
    return m.obj('incudine', k.list)


def mantice(wood, leather, iron):
    m = Mesh(); k = Mats()
    wd, le, fe = k(wood), k(leather), k(iron)
    cx, cy, cz = -0.7, 0.45, -2.85
    taper = lambda x: 0.32 + 0.68 * (x + 0.45) / 0.9                     # stretto verso il fuoco (-x)
    for y in (cy - 0.09, cy + 0.09):                                       # le due tavole
        t = box((0.9, 0.035, 0.5), tile=1.0, bevel=0.006, long_axis=0)
        for v in t.verts:
            v.co.z *= taper(v.co.x)
        m.add(t, wd, M=at(cx, y, cz))
    # il cuoio fra le tavole, con le pieghe
    t = bmesh.new(); uv = t.loops.layers.uv.new()
    n = 12; rings = []
    for i in range(n + 1):
        x = -0.42 + 0.84 * i / n
        hw, hh = 0.24 * taper(x), 0.075
        pts = [(-hw, -hh), (-hw * 0.8, 0), (-hw, hh), (hw, hh), (hw * 0.8, 0), (hw, -hh)]
        rings.append([t.verts.new((x, y, z)) for z, y in pts])
    for i in range(n):
        for j in range(6):
            j2 = (j + 1) % 6
            f = t.faces.new([rings[i][j], rings[i + 1][j], rings[i + 1][j2], rings[i][j2]])
            for l in f.loops:
                c = l.vert.co
                l[uv].uv = (c.z + c.y, c.x)
    m.add(t, le, M=at(cx, cy, cz))
    m.add(cyl(0.045, 0.02, 0.38, seg=10, tile=0.4), fe, smooth=True, M=at(cx - 0.42, cy, cz, rz=math.pi / 2))   # l'ugello verso il fuoco
    for s in (-1, 1):                                                       # i manici e il cavalletto
        m.add(box((0.3, 0.03, 0.05), tile=1.0, bevel=0.005, long_axis=0), wd, M=at(cx + 0.55, cy + s * 0.09, cz + s * 0.08))
        m.add(box((0.06, cy - 0.11, 0.06), tile=1.0, bevel=0.006, long_axis=1), wd, M=at(cx + s * 0.3, (cy - 0.11) / 2, cz))
    m.add(box((0.7, 0.05, 0.08), tile=1.0, bevel=0.006, long_axis=0), wd, M=at(cx, 0.15, cz))
    return m.obj('mantice', k.list)


def tinozza(wood, iron, water):
    m = Mesh(); k = Mats()
    wd, fe, aq = k(wood), k(iron), k(water)
    cx, cz = 2.6, -2.5
    m.add(cyl(0.36, 0.42, 0.6, seg=24, tile=0.8, caps=False), wd, M=at(cx, 0, cz))
    inner = cyl(0.33, 0.39, 0.6, seg=24, tile=0.8, caps=False)
    bmesh.ops.reverse_faces(inner, faces=inner.faces[:])
    m.add(inner, wd, M=at(cx, 0, cz))
    rim = lathe([(0.6, 0.39), (0.6, 0.42)], seg=24, cap=False)
    m.add(rim, wd, M=at(cx, 0, cz))
    m.add(cyl(0.34, 0.34, 0.04, seg=24, tile=0.8), wd, M=at(cx, 0.02, cz))
    m.add(cyl(0.385, 0.385, 0.002, seg=24, tile=1.0), aq, M=at(cx, 0.555, cz))
    for y in (0.1, 0.5):
        r = 0.36 + 0.06 * y / 0.6 + 0.008
        m.add(tube([(cx + math.cos(a) * r, y, cz + math.sin(a) * r) for a in [2 * math.pi * i / 32 for i in range(33)]], 0.012, seg=6), fe)
    return m.obj('tinozza', k.list)


def rastrelliera(wood, iron):
    """Vuota: le armi restano quelle di buildWeapon in world.js."""
    m = Mesh(); k = Mats()
    wd, fe = k(wood), k(iron)
    A = lambda x, y, z, **r: at(SW / 2 - 0.45, 0, 1.0, ry=-math.pi / 2) @ at(x, y, z, **r)
    for y in (0.35, 1.45):
        m.add(box((2.2, 0.08, 0.12), tile=1.5, bevel=0.01, long_axis=0), wd, M=A(0, y, 0))
    for x in (-1.05, 1.05):
        m.add(box((0.1, 1.7, 0.12), tile=1.5, bevel=0.012, long_axis=1), wd, M=A(x, 0.85, 0))
        m.add(box((0.14, 0.06, 0.3), tile=1.0, bevel=0.01, long_axis=2), wd, M=A(x, 0.03, 0))
    for i in range(5):                                                     # i pioli
        m.add(cyl(0.012, 0.012, 0.12, seg=8, tile=0.5), fe, smooth=True, M=A(-1.0 + i * 0.5, 1.45, 0.06, rx=math.pi / 2))
    return m.obj('rastrelliera', k.list)


def banco(wood, iron, steel):
    m = Mesh(); k = Mats()
    wd, fe, ac = k(wood), k(iron), k(steel)
    cx, cz = -SW / 2 + 0.75, 1.3
    m.add(box((0.8, 0.08, 2.0), tile=2.0, bevel=0.01, long_axis=2), wd, M=at(cx, 0.86, cz))
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.add(box((0.09, 0.82, 0.09), tile=1.0, bevel=0.008, long_axis=1), wd, M=at(cx + sx * 0.32, 0.41, cz + sz * 0.9))
    m.add(box((0.7, 0.035, 1.8), tile=2.0, bevel=0.006, long_axis=2), wd, M=at(cx, 0.16, cz))
    m.add(box((0.16, 0.12, 0.2), tile=0.5, bevel=0.01), fe, M=at(cx + 0.3, 0.96, cz + 0.85))          # la morsa
    m.add(cyl(0.01, 0.01, 0.3, seg=8, tile=0.5), fe, smooth=True, M=at(cx + 0.45, 0.96, cz + 0.85, rz=math.pi / 2))
    # gli attrezzi, dove stavano: martello, tenaglie, lima
    for i in range(3):
        A = lambda x, y, z, **r: at(-SW / 2 + 0.7, 0.9, 0.6 + i * 0.55, ry=i * 0.6) @ at(x, y, z, **r)
        if i == 0:
            m.add(cyl(0.014, 0.012, 0.32, seg=8, tile=0.4), wd, smooth=True, M=A(0, 0.016, -0.16, rx=math.pi / 2))
            m.add(box((0.1, 0.04, 0.04), tile=0.3, bevel=0.006), ac, M=A(0, 0.022, 0.16))
        elif i == 1:
            for s in (-1, 1):
                m.add(tube([(s * 0.012, 0.01, -0.2), (s * 0.02, 0.01, 0.05), (s * 0.006, 0.01, 0.14)], 0.007, seg=6), fe)
        else:
            m.add(box((0.025, 0.006, 0.22), tile=0.3, bevel=0.002), ac, M=A(0, 0.004, 0.05))
            m.add(cyl(0.013, 0.013, 0.1, seg=8, tile=0.4), wd, smooth=True, M=A(0, 0.013, -0.12, rx=math.pi / 2))
    return m.obj('banco', k.list)


# --- LA SARTORIA --------------------------------------------------------
ROLL_COLORS = ['3d1466', '7a1018', '1d2a6b', '2f4a24', 'c99a2e', 'e8d6a8']        # world.js
ROLL_KINDS = ['velluto', 'lana', 'lana', 'cotone', 'velluto', 'lino']


def bancone(wood, iron):
    m = Mesh(); k = Mats()
    wd, fe = k(wood), k(iron)
    cx, cz = 0.0, -0.9
    m.add(box((3.7, 0.05, 0.8), tile=2.0, bevel=0.008, long_axis=0), wd, M=at(cx, 0.925, cz))        # il piano, che sporge
    m.add(box((3.5, 0.88, 0.04), tile=2.0, bevel=0.006, long_axis=0), wd, M=at(cx, 0.46, cz + 0.31))  # il fronte a pannelli
    for i in range(5):
        x = cx - 1.75 + i * 3.5 / 4
        m.add(box((0.07, 0.88, 0.05), tile=1.0, bevel=0.008, long_axis=1), wd, M=at(x, 0.46, cz + 0.335))
    for s in (-1, 1):
        m.add(box((0.05, 0.88, 0.62), tile=1.0, bevel=0.006, long_axis=1), wd, M=at(cx + s * 1.73, 0.46, cz))
    m.add(box((3.5, 0.03, 0.6), tile=2.0, bevel=0.004, long_axis=0), wd, M=at(cx, 0.3, cz))
    m.add(box((1.0, 0.012, 0.03), tile=1.0, bevel=0.002, long_axis=0), wd, M=at(cx + 0.9, 0.956, cz - 0.15))   # il braccio da misura
    # le forbici, dove stavano
    for s in (-1, 1):
        m.add(tube([(0.7 + 0.05 * math.cos(a), 0.958, -0.85 + s * 0.03 + 0.03 * math.sin(a)) for a in [2 * math.pi * i / 12 for i in range(13)]], 0.006, seg=6), fe)
        m.add(box((0.012, 0.004, 0.16), tile=0.3, bevel=0.001), fe, M=at(0.7, 0.956, -0.85 - 0.1, ry=s * 0.12))
    return m.obj('bancone', k.list)


def stoffa_bancone():
    """La pezza sul bancone, che ricade dal bordo verso il cliente (il bordo del piano è a z -0,5)."""
    t = bmesh.new(); uv = t.loops.layers.uv.new()
    ns, nt = 28, 30
    flat, bend, hang = 0.65, 0.04, 0.3
    L = flat + bend + hang
    grid = []
    for i in range(nt + 1):
        u = L * i / nt
        row = []
        for j in range(ns + 1):
            s = -0.7 + 1.4 * j / ns
            if u <= flat:
                p = (s, 0.0, -0.25 + u)
            elif u <= flat + bend:
                a = (u - flat) / bend * math.pi / 2
                p = (s, -0.025 * (1 - math.cos(a)), 0.4 + 0.025 * math.sin(a))
            else:
                h = u - flat - bend
                k = h / hang
                p = (s, -0.025 - h, 0.428 + 0.03 * k * math.sin(2 * math.pi * s / 0.27 + 0.6) + 0.012 * k * math.sin(2 * math.pi * s / 0.11))
            row.append((t.verts.new(p), (s, u)))
        grid.append(row)
    for i in range(nt):
        for j in range(ns):
            q = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]   # normale verso l'alto
            f = t.faces.new([v for v, _ in q]); f.smooth = True
            for l, (_, c) in zip(f.loops, q):
                l[uv].uv = c
    t.normal_update()   # senza normali il guscio nasce sopra la stoffa
    bmesh.ops.solidify(t, geom=t.faces[:], thickness=0.004)
    return t


def scaffale(wood):
    m = Mesh()
    z = -SD / 2 + ST + 0.28
    for y in (0.6, 1.3, 2.0):
        m.add(box((3.4, 0.06, 0.5), tile=2.0, col=(random.randrange(7), 7), bevel=0.006, long_axis=0), 0, M=at(0, y, z))
    m.add(box((3.4, 0.05, 0.5), tile=2.0, bevel=0.006, long_axis=0), 0, M=at(0, 2.5, z))
    for s in (-1, 1):
        m.add(box((0.06, 2.55, 0.52), tile=2.0, bevel=0.008, long_axis=1), 0, M=at(s * 1.73, 1.275, z))
    m.add(box((3.4, 2.5, 0.02), tile=2.0, bevel=0, long_axis=0), 0, M=at(0, 1.25, z - 0.25))
    m.add(box((3.4, 0.1, 0.03), tile=2.0, bevel=0.004, long_axis=0), 0, M=at(0, 0.05, z + 0.24))   # lo zoccolo
    return m.obj('scaffale', [wood])


def rotoli(wood):
    m = Mesh(); k = Mats()
    wd = k(wood)
    z = -SD / 2 + ST + 0.28
    for y in (0.6, 1.3, 2.0):
        for i in range(6):
            c = (i + round(y * 10)) % 6
            st = k(stoffa(ROLL_KINDS[c], ROLL_COLORS[c]))
            x = -1.45 + i * 0.58
            m.add(cyl(0.13, 0.13, 0.46, seg=28, tile=1.0), st, smooth=True, M=at(x, y + 0.16, z - 0.23, rx=math.pi / 2))
            m.add(cyl(0.022, 0.022, 0.5, seg=10, tile=0.5), wd, smooth=True, M=at(x, y + 0.16, z - 0.25, rx=math.pi / 2))
    return m.obj('rotoli', k.list)


def manichini(wood):
    m = Mesh(); k = Mats()
    wd = k(wood)
    form = [(0.96, 0.03), (1.0, 0.17), (1.08, 0.21), (1.2, 0.19), (1.3, 0.16), (1.42, 0.19), (1.5, 0.2), (1.6, 0.19), (1.66, 0.13), (1.7, 0.05), (1.78, 0.045)]
    for x, z, body, cape in ((-2.7, 1.7, ('velluto', '5a1a6e'), ('lana', '7a1018')), (2.7, 1.7, ('lana', '1d2a6b'), ('lana', 'c99a2e'))):
        m.add(cyl(0.25, 0.3, 0.06, seg=24, tile=0.8), wd, M=at(x, 0, z))
        m.add(cyl(0.03, 0.03, 1.0, seg=10, tile=0.5), wd, smooth=True, M=at(x, 0.05, z))
        t = lathe(form, seg=28, uscale=0.19)
        for v in t.verts:
            v.co.z *= 0.62
        m.add(t, k(stoffa(*body)), M=at(x, 0, z))
        m.add(cyl(0.035, 0.03, 0.08, seg=10, tile=0.3), wd, smooth=True, M=at(x, 1.78, z))
        # il mantello: appeso alle spalle, le pieghe crescono verso il basso
        w = 0.72
        top = lambda s: (1.66 - 0.07 * (2 * s / w) ** 2, -0.15 + 0.13 * (2 * s / w) ** 2)
        cs = sheet(24, 26, lambda d: (-w / 2 - 0.05 * d, w / 2 + 0.05 * d), 1.05, 0.75, 0.2, x * 1.3, top=top, thick=0.004)
        m.add(cs, k(stoffa(*cape)), M=at(x, 0, z))
    return m.obj('manichini', k.list)


def stender(iron):
    m = Mesh()
    x, y, z0, z1 = -SW / 2 + 0.6, 1.85, -1.7, 0.5
    m.add(cyl(0.02, 0.02, z1 - z0 + 0.1, seg=10, tile=0.5), 0, smooth=True, M=at(x, y, z0 - 0.05, rx=math.pi / 2))
    for z in (z0 + 0.05, z1 - 0.05):
        m.add(tube([(-IN_X, y, z), (x, y, z)], 0.014, seg=6), 0)
        m.add(tube([(-IN_X, y - 0.35, z), (x + 0.05, y - 0.02, z)], 0.011, seg=6), 0)
    return m.obj('stender', [iron])


GARMENTS = [('velluto', '3d1466'), ('lana', '1a1a1f'), ('lana', '7a1018'), ('lino', '2f4a24'), ('lino', 'e8e2d6')]


def abiti(wood, iron, R):
    m = Mesh(); k = Mats()
    wd, fe = k(wood), k(iron)
    x = -SW / 2 + 0.6
    def half(d):
        s = max(0.0, min(1.0, (d - 0.22) / 0.1)); s = s * s * (3 - 2 * s)
        return 0.25 * (1 - s) + (0.18 + 0.07 * max(0.0, d - 0.3) / 0.6) * s
    for i, cl in enumerate(GARMENTS):
        z = -1.5 + i * 0.45
        A = lambda px, py, pz, **r: at(x, 0, z, ry=math.pi / 2) @ at(px, py, pz, **r)
        top = lambda s: (1.79 - 0.06 * (s / 0.25) ** 2, 0.0)
        g = sheet(20, 22, lambda d: (-half(d), half(d)), 0.9, 0.5, 0.16, i * 2.1 + R.random(), top=top, thick=0.028)
        m.add(g, k(stoffa(*cl)), M=A(0, 0, 0))
        m.add(tube([(-0.21, 1.77, 0), (0, 1.81, 0), (0.21, 1.77, 0)], 0.011, seg=6), wd, M=A(0, 0, 0))   # la gruccia
        m.add(tube([(0, 1.81, 0), (0, 1.86, 0), (0.025, 1.885, 0), (0.045, 1.86, 0)], 0.004, seg=5), fe, M=A(0, 0, 0))
    return m.obj('abiti', k.list)


def specchio_sarta(wood, mirror):
    m = Mesh(); k = Mats()
    wd, sp = k(wood), k(mirror)
    x, y, z = SW / 2 - ST - 0.04, 1.2, -0.4
    m.add(box((0.02, 1.85, 0.95), tile=1.0, bevel=0.004, long_axis=1), wd, M=at(x + 0.01, y, z))
    m.add(box((0.004, 1.7, 0.8), tile=1.0, bevel=0), sp, M=at(x - 0.012, y, z))
    for s in (-1, 1):
        m.add(box((0.05, 0.075, 0.95), tile=1.0, bevel=0.01, long_axis=2), wd, M=at(x - 0.015, y + s * 0.8875, z))
        m.add(box((0.05, 1.85, 0.075), tile=1.0, bevel=0.01, long_axis=1), wd, M=at(x - 0.015, y, z + s * 0.4375))
    return m.obj('specchio_sarta', k.list)


# --- LUCI E PROVE ----------------------------------------------------------
def lamps(shop):
    """Le lampade come in world.js: calda al soffitto; nella forgia anche il fuoco."""
    sc = bpy.context.scene
    out = []
    def point(name, p, col, w, r=0.12):
        L = bpy.data.objects.new(name, bpy.data.lights.new(name, 'POINT'))
        L.data.energy = w; L.data.color = col; L.data.shadow_soft_size = r
        L.location = C._bl(p)
        sc.collection.objects.link(L); out.append(L)
    point('lampada', (0, SH - 0.7, -0.4), (1.0, 0.69, 0.44), 140)
    if shop == 'forgia':
        point('fuoco', (-2.2, 1.6, -2.1), (1.0, 0.42, 0.13), 160, 0.4)
    w = bpy.data.worlds.new('buio'); w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.012, 0.014, 0.02, 1)
    sc.world = w
    return out


def render_door(path):
    """Un'occhiata dalla porta, come chi entra."""
    sc = bpy.context.scene
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.location = C._bl((0.3, 1.65, 3.0))
    d = C._bl((-0.2, 1.1, -3.0)) - cam.location
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 18
    sc.camera = cam
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.use_denoising = True
    sc.render.film_transparent = False
    sc.render.resolution_x, sc.render.resolution_y = 960, 640
    sc.render.pixel_aspect_x = sc.render.pixel_aspect_y = 1.0
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.exposure = 0.0
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)
    print('RENDER', path)


# --- COSTRUZIONE ---------------------------------------------------------
def build(shop, res):
    R = random.Random(1296 if shop == 'forgia' else 2207)
    random.seed(7)
    if shop == 'forgia':
        brick = darkened('mattoni_anneriti', 'medieval_red_brick', res, 0.55)
        wood = C.pbr_material('legno', 'wood_planks_grey', res)
        iron = C.pbr_material('ferro', 'rusty_metal_02', res, metallic=0.6)
        floor = C.pbr_material('lastre', 'monastery_stone_floor', res)
        steel = mat('acciaio', lambda: plain('acciaio', (0.3, 0.3, 0.31), 0.32, metal=1.0))
        coal = mat('carbone', lambda: plain('carbone', (0.025, 0.024, 0.023), 0.8))
        ember = mat('brace', lambda: plain('brace', (0.08, 0.03, 0.01), 0.7, emit=(1.0, 0.33, 0.07), strength=8.0))
        ash = mat('cenere', lambda: plain('cenere', (0.05, 0.045, 0.042), 0.95))
        water = mat('acqua', lambda: plain('acqua', (0.02, 0.028, 0.032), 0.05))
        glass = mat('vetro_finestra', lambda: plain('vetro_finestra', (0.4, 0.45, 0.5), 0.12, emit=(0.45, 0.5, 0.6), strength=0.35))
        lead = mat('piombo', lambda: plain('piombo', (0.07, 0.07, 0.075), 0.5, metal=0.8))
        objs = [focolare(brick, iron, wood, coal, ember, ash, R), incudine(iron, steel, wood), mantice(wood, stoffa('cuoio', '5a3a22'), iron),
                tinozza(wood, iron, water), rastrelliera(wood, iron), banco(wood, iron, steel),
                pareti(brick, glass, lead, wood), soffitto(wood, R), pavimento(floor, 2.0)]
        mid = ['incudine']
    else:
        plaster = C.pbr_material('intonaco', 'worn_plaster_wall', res)
        wood = C.pbr_material('assi', 'old_planks_02', res)
        iron = mat('ferro_scuro', lambda: plain('ferro_scuro', (0.06, 0.06, 0.065), 0.45, metal=1.0))
        mirror = mat('specchio', lambda: plain('specchio', (0.9, 0.92, 0.95), 0.04, metal=1.0))
        glass = mat('vetro_finestra', lambda: plain('vetro_finestra', (0.4, 0.45, 0.5), 0.12, emit=(0.45, 0.5, 0.6), strength=0.35))
        lead = mat('piombo', lambda: plain('piombo', (0.07, 0.07, 0.075), 0.5, metal=0.8))
        bn = bancone(wood, iron)
        # la pezza sul bancone fa parte del bancone
        cl = Mesh(); cl.add(stoffa_bancone(), 0, M=at(-0.6, 0.955, -0.9))
        pz = cl.obj('_pezza', [stoffa('lana', '7a1018')])
        bpy.ops.object.select_all(action='DESELECT')
        bn.select_set(True); pz.select_set(True); bpy.context.view_layer.objects.active = bn
        bpy.ops.object.join()
        objs = [bn, scaffale(wood), rotoli(wood), manichini(wood), stender(iron), abiti(wood, iron, R), specchio_sarta(wood, mirror),
                pareti(plaster, glass, lead, wood), soffitto(wood, R), pavimento(wood, 2.0)]
        mid = ['bancone', 'manichini']
    return objs, mid


def main():
    out = C.out_dir()
    samples = int(os.environ.get('BOTTEGHE_SAMPLES', '24'))
    shops = os.environ.get('BOTTEGHE_SOLO', 'forgia,sartoria').split(',')
    sizes = {}
    for shop in shops:
        _mats.clear()
        sc = C.reset_scene()
        objs, mid = build(shop, TIERS[0][1])
        for o in objs:
            shade(o)
            img = C.bake_masks(o, TIERS[0][2], wet_line=-1.0, samples=samples)
            img.name = f'{shop}_{o.name}_masks'
            o['masks'] = img.name
            print('PEZZO', shop, o.name, len(o.data.polygons))
        lamps(shop)
        tier0 = os.path.join(out, TIERS[0][0]); os.makedirs(tier0, exist_ok=True)
        atlas = C.render_room_atlas(sc, TIERS[0][3], os.path.join(tier0, f'{shop}_stanza.webp'),
                                    room=(SW, SH, SD), mid=[o for o in objs if o.name in mid], samples=int(os.environ.get('ATLANTE_SAMPLES', '64')))
        if os.environ.get('BOTTEGHE_RENDER'):
            render_door(os.path.join(os.environ['BOTTEGHE_RENDER'], f'{shop}_porta.png'))
        lods = []
        for o in objs:
            lods += C.make_lods(o)
        for tier, tex, mres, tile in TIERS:
            d = os.path.join(out, tier); os.makedirs(d, exist_ok=True)
            if tier != TIERS[0][0]:
                atlas.scale(tile * 3, tile * 2)
                atlas.filepath_raw = os.path.join(d, f'{shop}_stanza.webp')
                atlas.file_format = 'WEBP'
                sc.render.image_settings.quality = 82
                atlas.save()
            C.export_glb(lods, os.path.join(d, f'{shop}.glb'), tex_res=tex, mask_res=mres)
            files = [f for f in os.listdir(d) if f.startswith(shop)]
            sizes[(shop, tier)] = sum(os.path.getsize(os.path.join(d, f)) for f in files)
    for tier, *_ in TIERS:
        print('PESO', tier, round(sum(v for (s, t), v in sizes.items() if t == tier) / 1e6, 2), 'MB')


if __name__ == '__main__':
    main()

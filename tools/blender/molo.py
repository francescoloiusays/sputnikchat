# =====================================================================
#  IL MOLO, costruito da codice (run.sh tools/blender/molo.py public/models/molo)
#  Tutto in metri del gioco, con gli assi del gioco (Y in alto): ogni pezzo
#  si costruisce così e alla fine la mesh si gira per Blender (Z in alto);
#  l'esportatore glTF la rigira. Nodi del GLB:
#    pontile, pali, oggetti        → coordinate del mondo (come world.js buildDock)
#    riva                          → x, z del mondo; y sopra il terreno (il gioco la posa sul suolo)
#    barca_traghettatore           → locale: linea di galleggiamento a y 0, prua verso +z
#    barca_rovesciata              → locale come kit() in bancarelle.js (lunga x, bocca verso +z)
#  Ogni nodo ha tre livelli: <nome>_LOD0/1/2.
# =====================================================================
import os
import sys
import math
import random
sys.path.insert(0, os.path.dirname(__file__))
import bpy
import bmesh
from mathutils import Vector, Matrix, noise
import common as C

R = random.Random(1296)
TO_BL = Matrix.Rotation(math.pi / 2, 4, 'X')        # gioco (x, y, z) → Blender (x, -z, y)
Y_UP = Matrix.Rotation(-math.pi / 2, 4, 'X')        # i primitivi di bmesh sono lungo Z: questo li mette lungo Y
X0, Z0, Z1, W, DECK = 0.0, 86.0, 100.0, 2.6, 0.70   # world.js buildDock: il piano del pontile è a y 0,70
POSTS = [(s * W / 2, z) for s in (-1, 1) for z in (86.0, 89.5, 93.0, 96.5, 100.0)]


# --- COSTRUTTORE: tanti pezzi in un solo bmesh, con UV e materiale ---
class Mesh:
    def __init__(self):
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.verify()

    def add(self, t, mat=0, smooth=False, M=None):
        if M is not None:
            bmesh.ops.transform(t, matrix=M, verts=t.verts)
        tuv = t.loops.layers.uv.active
        vm = {v: self.bm.verts.new(v.co) for v in t.verts}
        for f in t.faces:
            try:
                nf = self.bm.faces.new([vm[v] for v in f.verts])
            except ValueError:
                continue
            nf.material_index = mat
            nf.smooth = smooth or f.smooth
            for l, nl in zip(f.loops, nf.loops):
                nl[self.uv].uv = l[tuv].uv if tuv else (0, 0)
        t.free()

    def obj(self, name, mats):
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        me.uv_layers[0].name = 'UVMap'   # il nome che cercano i nodi del rilievo
        me.transform(TO_BL)
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        for m in mats:
            me.materials.append(m)
        return o


def _axis(n):
    a = [abs(n.x), abs(n.y), abs(n.z)]
    return a.index(max(a))


def box(size, tile=1.0, col=None, voff=(0.0, 0.0), bevel=0.008, long_axis=None):
    """Una scatola centrata nell'origine, smussata. UV: V lungo il lato più lungo (la venatura);
    col=(k, n): la faccia usa solo la colonna k di n della texture (un'asse vera, non un pezzo di pavimento)."""
    t = bmesh.new()
    bmesh.ops.create_cube(t, size=1.0)
    for v in t.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    t.normal_update()
    L = long_axis if long_axis is not None else size.index(max(size))
    uv = t.loops.layers.uv.new()
    for f in t.faces:
        n = _axis(f.normal)
        others = [a for a in (0, 1, 2) if a != n]
        for l in f.loops:
            c = l.vert.co
            if n != L:
                o = [a for a in others if a != L][0]
                if col:
                    u = (col[0] + 0.06 + 0.88 * (c[o] / size[o] + 0.5)) / col[1]
                else:
                    u = c[o] / tile + voff[0]
                l[uv].uv = (u, c[L] / tile + voff[1])
            else:
                l[uv].uv = (c[others[0]] / tile + voff[0], c[others[1]] / tile + voff[1])
    if bevel > 0:
        bmesh.ops.bevel(t, geom=list(t.edges), offset=bevel, offset_type='OFFSET', segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
    return t


def _fix_seam(t, uv, period):
    for f in t.faces:
        us = [l[uv].uv.x for l in f.loops]
        if max(us) - min(us) > period / 2:
            for l in f.loops:
                if l[uv].uv.x < period / 2:
                    l[uv].uv.x += period


def cyl(r1, r2, h, seg=16, tile=1.0, rough=0.0, seed=0, caps=True):
    """Un cilindro lungo Y, base a y 0. rough: irregolarità del legno (frazione del raggio)."""
    t = bmesh.new()
    rings = max(2, int(h / 0.12) + 1) if rough > 0 else 2
    uv = t.loops.layers.uv.new()
    grid = []
    for i in range(rings):
        y = h * i / (rings - 1)
        r = r1 + (r2 - r1) * i / (rings - 1)
        ring = []
        for j in range(seg):
            a = 2 * math.pi * j / seg
            k = 1 + rough * noise.noise(Vector((math.cos(a) * 2 + seed, y * 1.7, math.sin(a) * 2))) if rough else 1
            ring.append(t.verts.new((math.cos(a) * r * k, y, math.sin(a) * r * k)))
        grid.append(ring)
    circ = 2 * math.pi * (r1 + r2) / 2
    for i in range(rings - 1):
        for j in range(seg):
            j2 = (j + 1) % seg
            f = t.faces.new([grid[i][j], grid[i][j2], grid[i + 1][j2], grid[i + 1][j]])
            f.smooth = True
            for l, (jj, ii) in zip(f.loops, [(j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1)]):
                l[uv].uv = (jj / seg * circ / tile, h * ii / (rings - 1) / tile)
    if caps:
        for ring, rev in ((grid[0], True), (grid[-1], False)):
            f = t.faces.new(list(reversed(ring)) if rev else ring)
            for l in f.loops:
                l[uv].uv = (l.vert.co.x / tile + 0.5, l.vert.co.z / tile + 0.5)
    return t


def tube(path, r, seg=8, tile=0.5):
    """Una corda (o un tondino) lungo i punti path."""
    t = bmesh.new()
    uv = t.loops.layers.uv.new()
    rings, dist, a = [], 0.0, None
    for i, p in enumerate(path):
        p = Vector(p)
        d = (Vector(path[min(i + 1, len(path) - 1)]) - Vector(path[max(i - 1, 0)])).normalized()
        # il riferimento si trascina lungo la corda: niente attorcigliamenti
        a = d.orthogonal().normalized() if a is None else (a - d * a.dot(d)).normalized()
        b = d.cross(a).normalized()
        if i:
            dist += (p - Vector(path[i - 1])).length
        rings.append(([t.verts.new(p + (a * math.cos(2 * math.pi * j / seg) + b * math.sin(2 * math.pi * j / seg)) * r) for j in range(seg)], dist))
    for i in range(len(rings) - 1):
        (r0, d0), (r1_, d1) = rings[i], rings[i + 1]
        for j in range(seg):
            j2 = (j + 1) % seg
            f = t.faces.new([r0[j], r0[j2], r1_[j2], r1_[j]])
            f.smooth = True
            for l, (u, v) in zip(f.loops, [(j / seg, d0), ((j + 1) / seg, d0), ((j + 1) / seg, d1), (j / seg, d1)]):
                l[uv].uv = (u, v / tile)
    return t


def rock(radius, flat=0.6, seed=0, tile=2.0, sub=3):
    t = bmesh.new()
    bmesh.ops.create_icosphere(t, subdivisions=sub, radius=1.0)
    for v in t.verts:
        n = v.co.normalized()
        k = 1 + 0.28 * noise.noise(n * 1.6 + Vector((seed, seed * 0.3, 0))) + 0.08 * noise.noise(n * 5 + Vector((0, seed, 0)))
        v.co = Vector((n.x * k, n.y * k * flat, n.z * k)) * radius
    uv = t.loops.layers.uv.new()
    t.normal_update()
    for f in t.faces:
        f.smooth = True
        a = _axis(f.normal)
        for l in f.loops:
            c = l.vert.co
            l[uv].uv = ((c.x if a != 0 else c.z) / tile + seed, (c.y if a == 2 else c.z if a == 1 else c.y) / tile)
    return t


def at(x, y, z, rx=0.0, ry=0.0, rz=0.0):
    """Matrice come in Three.js: prima la rotazione (ordine XYZ), poi la posizione."""
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')


# --- MATERIALI ---
def plain(name, rgb, rough=0.9, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    return m


def net_material(res=512):
    """La rete: maglie a rombo in un'immagine con trasparenza (si esporta come MASK)."""
    img = bpy.data.images.new('rete', res, res, alpha=True)
    px = [0.0] * (res * res * 4)
    cell = res / 8
    for y in range(res):
        for x in range(res):
            a = ((x + y) % cell) < 2.2 or ((x - y) % cell) < 2.2
            if a:
                i = (y * res + x) * 4
                px[i:i + 4] = [0.62, 0.56, 0.42, 1.0]
    img.pixels[:] = px
    img.pack()
    m = bpy.data.materials.new('rete')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = img
    rd = nt.nodes.new('ShaderNodeMath'); rd.operation = 'ROUND'
    nt.links.new(n.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(n.outputs['Alpha'], rd.inputs[0])
    nt.links.new(rd.outputs[0], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = 1.0
    return m


# --- IL PONTILE: assi vere con le fessure, tre correnti, le traverse sui pali, i chiodi ---
def build_pontile(M):
    m = Mesh()
    z, i = Z0 - 0.24, 0
    while z < Z1 + 0.24:
        wd = R.uniform(0.22, 0.27)
        if z + wd > Z1 + 0.26:
            break
        L = W + R.uniform(-0.05, 0.06)
        t = box((L, 0.055, wd), tile=2.0, col=(R.randrange(7), 7), voff=(0, R.random()), bevel=0.007, long_axis=0)
        m.add(t, 0, M=at(X0 + R.uniform(-0.03, 0.03), DECK - 0.0275 + R.uniform(-0.007, 0.004), z + wd / 2,
                         rx=R.uniform(-0.012, 0.012), ry=R.uniform(-0.008, 0.008), rz=R.uniform(-0.006, 0.006)))
        # due chiodi per ogni corrente
        for sx in (-1.1, 0.0, 1.1):
            for dz in (-wd * 0.28, wd * 0.28):
                n = cyl(0.0055, 0.005, 0.004, seg=6, tile=0.05)
                m.add(n, 2, M=at(X0 + sx + R.uniform(-0.01, 0.01), DECK - 0.001, z + wd / 2 + dz))
        z += wd + R.uniform(0.012, 0.022)
        i += 1
    # i correnti sotto le assi, per il lungo
    for sx in (-1.1, 0.0, 1.1):
        m.add(box((0.12, 0.18, Z1 - Z0 + 0.5), tile=1.5, voff=(R.random(), 0), bevel=0.01), 1, M=at(X0 + sx, DECK - 0.055 - 0.09, (Z0 + Z1) / 2))
    # le traverse sopra i pali
    for z in (86.0, 89.5, 93.0, 96.5, 100.0):
        m.add(box((W + 0.4, 0.2, 0.14), tile=1.5, voff=(R.random(), 0), bevel=0.01), 1, M=at(X0, DECK - 0.235 - 0.1, z))
    return m.obj('pontile', [M['assi'], M['travi'], M['chiodi']]), i


# --- I PALI: dieci, irregolari, con le croci di rinforzo verso la punta ---
def build_pali(M):
    m = Mesh()
    for k, (x, z) in enumerate(POSTS):
        r = R.uniform(0.125, 0.15)
        t = cyl(r * 1.08, r, 3.0, seg=20, tile=1.5, rough=0.05, seed=k * 3.1)
        m.add(t, 0, M=at(x + R.uniform(-0.03, 0.03), -2.05, z + R.uniform(-0.03, 0.03), rx=R.uniform(-0.02, 0.02), rz=R.uniform(-0.02, 0.02)))
    for s in (-1, 1):
        for za, zb in ((93.0, 96.5), (96.5, 100.0)):
            for up in (True, False):
                ya, yb = (-0.6, 0.35) if up else (0.35, -0.6)
                p0, p1 = Vector((s * (W / 2 + 0.16), ya, za)), Vector((s * (W / 2 + 0.16), yb, zb))
                d = p1 - p0
                t = box((0.06, 0.12, d.length), tile=1.5, voff=(R.random(), 0), bevel=0.008)
                m.add(t, 0, M=Matrix.Translation((p0 + p1) / 2) @ Matrix.Rotation(-math.atan2(d.y, d.z), 4, 'X'))
    return m.obj('pali', [M['pali']])


# --- LA BARCA DEL TRAGHETTATORE: fasciame a clinker, panche, remi ---
def hull_point(u, v, L=3.6, B=1.3):
    if u < 0.42:
        s = u / 0.42; shape = 0.62 + 0.38 * (1 - (1 - s) ** 2)
    else:
        s = (u - 0.42) / 0.58; shape = math.sqrt(max(0.0, 1 - s ** 2.2))
    bw = B / 2 * shape
    yk = -0.22 + 0.28 * max(0.0, (u - 0.72) / 0.28) ** 2 + 0.06 * max(0.0, (0.12 - u) / 0.12)
    yg = 0.30 + 0.14 * (2 * u - 1) ** 2 + 0.06 * max(0.0, u - 0.8) / 0.2
    phi = v * math.pi / 2
    strake = abs(v) * 6
    lap = 0.012 * (strake - math.floor(strake))          # ogni corso sormonta quello sotto
    x = (bw + lap) * math.sin(phi)
    y = yk + (yg - yk) * (1 - math.cos(phi)) ** 1.25
    return Vector((x, y, (u - 0.5) * L)), bw, yg


def build_barca(M):
    m = Mesh()
    nu, nv = 44, 60
    t = bmesh.new(); uv = t.loops.layers.uv.new()
    grid = [[t.verts.new(hull_point(i / nu, -1 + 2 * j / nv)[0]) for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            f = t.faces.new([grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]])
            f.smooth = True
            for l, (ii, jj) in zip(f.loops, [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]):
                l[uv].uv = (jj / nv * 2.2 / 1.5, ii / nu * 3.6 / 1.5)
    bmesh.ops.remove_doubles(t, verts=t.verts, dist=0.0005)
    bmesh.ops.solidify(t, geom=list(t.faces), thickness=0.028)
    m.add(t, 0)
    # lo specchio di poppa
    ring = [hull_point(0.0, -1 + 2 * j / 20)[0] for j in range(21)]
    t = bmesh.new(); uv = t.loops.layers.uv.new()
    vs = [t.verts.new(p + Vector((0, 0, -0.01))) for p in ring]
    f = t.faces.new(vs)
    for l in f.loops:
        l[uv].uv = (l.vert.co.x / 1.5, l.vert.co.y / 1.5)
    bmesh.ops.solidify(t, geom=[f], thickness=0.035)
    m.add(t, 0)
    # le falchette: un tondino lungo il bordo
    for s in (-1, 1):
        m.add(tube([hull_point(i / 30, s)[0] + Vector((0, 0.012, 0)) for i in range(31)], 0.028, seg=8, tile=1.0), 1, smooth=True)
    # la chiglia
    m.add(tube([hull_point(i / 30, 0)[0] - Vector((0, 0.02, 0)) for i in range(31)], 0.035, seg=6, tile=1.0), 1, smooth=True)
    # le panche
    for u in (0.28, 0.62):
        p, bw, yg = hull_point(u, 1)
        yk = hull_point(u, 0)[0].y
        ys = yg - 0.17
        # la larghezza dello scafo a quella quota (più in basso si stringe): la panca non deve bucare il fianco
        phi = math.acos(1 - ((ys - yk) / (yg - yk)) ** (1 / 1.25))
        half = bw * math.sin(phi) - 0.035
        m.add(box((half * 2, 0.035, 0.24), tile=1.5, col=(R.randrange(7), 7), long_axis=0), 1, M=at(0, ys, p.z))
    # i remi, appoggiati sulle panche
    for s in (-1, 1):
        t = cyl(0.022, 0.02, 2.2, seg=10, tile=1.0)
        m.add(t, 1, M=at(s * 0.22, 0.2, -0.9) @ Matrix.Rotation(math.pi / 2 - 0.03 * s, 4, 'X'))
        m.add(box((0.13, 0.016, 0.52), tile=1.0, long_axis=2), 1, M=at(s * 0.22, 0.2 + 0.03, 1.55))
    # una cima arrotolata a prua
    coil = [(math.cos(a) * (0.13 + 0.006 * a), -0.02 + 0.012 * a / (2 * math.pi), 1.05 + math.sin(a) * (0.13 + 0.006 * a)) for a in [k * 0.3 for k in range(70)]]
    m.add(tube(coil, 0.014, seg=6), 2, smooth=True)
    return m.obj('barca_traghettatore', [M['scafo'], M['assi'], M['corda']])


# --- GLI OGGETTI: secchio, cassa, canne, cime, bitte, rete, lanterna sul palo ---
def build_oggetti(M):
    m = Mesh()
    x, y, z1 = X0, DECK, Z1
    # il secchio a doghe con due cerchi di ferro (world.js: x+0.85, z1-1.1)
    bx, bz = x + 0.85, z1 - 1.1
    for k in range(14):
        a = 2 * math.pi * k / 14
        t = box((0.085, 0.34, 0.025), tile=1.0, col=(R.randrange(7), 7), long_axis=1, bevel=0.004)
        m.add(t, 0, M=at(bx + math.cos(a) * 0.18, y + 0.17, bz + math.sin(a) * 0.18, ry=-a + math.pi / 2, rz=0.0) @ Matrix.Rotation(0.1, 4, 'X'))
    m.add(cyl(0.16, 0.16, 0.02, seg=20, tile=1.0), 0, M=at(bx, y + 0.02, bz))
    for hy in (0.07, 0.27):
        ring = [(bx + math.cos(a) * (0.188 + 0.012 * hy), y + hy, bz + math.sin(a) * (0.188 + 0.012 * hy)) for a in [k * 2 * math.pi / 32 for k in range(33)]]
        m.add(tube(ring, 0.008, seg=6), 1, smooth=True)
    # la cassa di tavole (x+0.8, z1-2.1, 0.6 × 0.45 × 0.5)
    cx, cz = x + 0.8, z1 - 2.1
    for row in range(3):
        for s in (-1, 1):
            m.add(box((0.6, 0.13, 0.022), tile=2.0, col=(R.randrange(7), 7), long_axis=0, bevel=0.004), 0, M=at(cx, y + 0.08 + row * 0.15, cz + s * 0.24))
            m.add(box((0.022, 0.13, 0.46), tile=2.0, col=(R.randrange(7), 7), long_axis=2, bevel=0.004), 0, M=at(cx + s * 0.29, y + 0.08 + row * 0.15, cz))
    for k in range(4):
        m.add(box((0.6, 0.022, 0.11), tile=2.0, col=(R.randrange(7), 7), long_axis=0, bevel=0.004), 0, M=at(cx, y + 0.46, cz - 0.18 + k * 0.12))
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.add(box((0.04, 0.46, 0.04), tile=1.0, bevel=0.004), 0, M=at(cx + sx * 0.27, y + 0.23, cz + sz * 0.22))
    # le due canne appoggiate (come world.js)
    for dx in (0.62, 0.78):
        m.add(cyl(0.025, 0.012, 2.3, seg=8, tile=1.0), 3, M=at(x + dx, y + 1.1, z1 - 2.55, rx=-0.28) @ Matrix.Translation((0, -1.15, 0)))
    # le bitte di ferro in punta, con la cima attorno a una
    for sx in (-1, 1):
        bxx, bzz = x + sx * 1.05, z1 - 0.35
        m.add(cyl(0.075, 0.07, 0.26, seg=18, tile=0.6), 1, M=at(bxx, y, bzz))
        m.add(cyl(0.11, 0.11, 0.04, seg=18, tile=0.6), 1, M=at(bxx, y + 0.26, bzz))
        m.add(cyl(0.12, 0.12, 0.015, seg=18, tile=0.6), 1, M=at(bxx, y, bzz))
    wrap = [(x + 1.05 + math.cos(a) * 0.09, y + 0.06 + 0.018 * a / (2 * math.pi), z1 - 0.35 + math.sin(a) * 0.09) for a in [k * 0.35 for k in range(54)]]
    tail = [(x + 1.05 + 0.09, y + 0.12, z1 - 0.35), (x + 1.25, y + 0.05, z1 - 0.1), (x + 1.36, y - 0.2, z1 + 0.05), (x + 1.5, y - 0.55, z1 - 0.4), (x + 1.9, y - 0.62, z1 - 1.4)]
    m.add(tube(wrap + tail, 0.016, seg=7), 2, smooth=True)
    # una cima arrotolata sulle assi
    coil = [(x - 0.7 + math.cos(a) * (0.08 + 0.008 * a), y + 0.016 + 0.003 * a, z1 - 1.4 + math.sin(a) * (0.08 + 0.008 * a)) for a in [k * 0.3 for k in range(90)]]
    m.add(tube(coil, 0.015, seg=6), 2, smooth=True)
    # la lanterna sul palo in punta (world.js: x - w/2 - 0.1, fiamma a y + 1,95)
    px, pz = x - W / 2 - 0.1, z1
    m.add(cyl(0.065, 0.055, 2.0, seg=14, tile=1.0, rough=0.04, seed=9), 0, M=at(px, y - 0.05, pz))
    m.add(box((0.05, 0.05, 0.42), tile=1.0, bevel=0.005), 0, M=at(px, y + 1.9, pz + 0.17))
    ly = y + 1.95 - 0.2
    m.add(cyl(0.13, 0.13, 0.025, seg=6, tile=0.5), 1, M=at(px, ly, pz))
    m.add(cyl(0.09, 0.15, 0.08, seg=6, tile=0.5), 1, M=at(px, ly + 0.36, pz))
    for k in range(6):
        a = 2 * math.pi * k / 6
        m.add(cyl(0.008, 0.008, 0.36, seg=5, tile=0.5), 1, M=at(px + math.cos(a) * 0.12, ly + 0.01, pz + math.sin(a) * 0.12))
    m.add(cyl(0.105, 0.105, 0.34, seg=6, tile=0.5, caps=False), 4, M=at(px, ly + 0.02, pz))
    m.add(tube([(px, ly + 0.44, pz), (px, ly + 0.5, pz + 0.06), (px, ly + 0.47, pz + 0.12)], 0.01, seg=6), 1, smooth=True)
    # la rete stesa sulla cassa
    t = bmesh.new(); uv = t.loops.layers.uv.new()
    nx, nz = 12, 10
    gv = []
    for i in range(nx + 1):
        row = []
        for j in range(nz + 1):
            u, v = i / nx, j / nz
            xx = cx - 0.45 + u * 0.9
            zz = cz - 0.45 + v * 0.9
            on = abs(xx - cx) < 0.31 and abs(zz - cz) < 0.26
            yy = y + (0.475 if on else max(0.01, 0.475 - (max(abs(xx - cx) - 0.31, 0) + max(abs(zz - cz) - 0.26, 0)) * 3.2)) + 0.01 * noise.noise(Vector((xx * 9, zz * 9, 1)))
            row.append(t.verts.new((xx, yy, zz)))
        gv.append(row)
    for i in range(nx):
        for j in range(nz):
            f = t.faces.new([gv[i][j], gv[i][j + 1], gv[i + 1][j + 1], gv[i + 1][j]])
            f.smooth = True
            for l, (ii, jj) in zip(f.loops, [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]):
                l[uv].uv = (ii / nx * 2, jj / nz * 2)
    m.add(t, 5)
    return m.obj('oggetti', [M['assi'], M['ferro'], M['corda'], M['canna'], M['vetro'], M['rete']])


# --- LA RIVA: sassi con le alghe e legni portati dal mare, z 80..86, |x| < 8 (fuori dal sentiero) ---
def build_riva(M):
    m = Mesh()
    k = 0
    while k < 34:
        x, z = R.uniform(-8, 8), R.uniform(80, 86)
        if abs(x) < 1.9:
            continue
        r = R.uniform(0.08, 0.42) * (1 if R.random() < 0.8 else 1.4)
        m.add(rock(r, flat=R.uniform(0.45, 0.7), seed=k * 1.7), 0, M=at(x, r * 0.12, z, ry=R.uniform(0, 6.28)))
        k += 1
    for j in range(4):
        x, z = R.choice((-1, 1)) * R.uniform(2.4, 7), R.uniform(80.5, 85.5)
        Ln = R.uniform(0.9, 2.2)
        t = cyl(R.uniform(0.05, 0.09), R.uniform(0.03, 0.06), Ln, seg=12, tile=1.5, rough=0.12, seed=j * 5)
        m.add(t, 1, M=at(x, 0.05, z, ry=R.uniform(0, 6.28)) @ Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Translation((0, -Ln / 2, 0)))
    return m.obj('riva', [M['sassi'], M['pali']])


# --- LA BARCA ROVESCIATA della Retaia: lo scafo, la chiglia, le ruote, i muretti, i pali ---
def build_barca_rovesciata(M):
    m = Mesh()
    LEN, RAD, H0 = 6.4, 1.85, 1.15
    nx, na = 48, 72
    t = bmesh.new(); uv = t.loops.layers.uv.new()
    grid = []
    for i in range(nx + 1):
        tt = -1 + 2 * i / nx
        k = math.sqrt(max(0.06, 1 - abs(tt) ** 2.4))
        row = []
        for j in range(na + 1):
            th = math.pi * j / na
            strake = th / math.pi * 11
            lap = 1 + 0.008 * (strake - math.floor(strake))
            y = H0 + math.sin(th) * RAD * (0.55 + 0.45 * k) * lap + abs(tt) ** 3 * 0.35
            zz = math.cos(th) * RAD * k * lap
            row.append(t.verts.new((tt * LEN / 2, y, zz)))
        grid.append(row)
    for i in range(nx):
        for j in range(na):
            f = t.faces.new([grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]])
            f.smooth = True
            for l, (ii, jj) in zip(f.loops, [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]):
                l[uv].uv = (jj / na * math.pi * RAD / 1.5, ii / nx * LEN / 1.5)
    bmesh.ops.solidify(t, geom=list(t.faces), thickness=0.05)
    m.add(t, 0)
    m.add(box((LEN + 0.3, 0.16, 0.16), tile=1.5), 1, M=at(0, H0 + RAD + 0.02, 0))
    for s in (-1, 1):
        m.add(box((0.16, 1.5, 0.16), tile=1.5), 1, M=at(s * (LEN / 2 + 0.05), H0 + 0.85, 0, rz=-s * 0.35))
        m.add(cyl(0.12, 0.1, H0 + 0.2, seg=14, tile=1.0, rough=0.06, seed=s), 3, M=at(s * (LEN / 2 - 0.6), 0, RAD * 0.75))
    # i muretti a secco: sassi uno sull'altro
    def wall(cx, cz, sx, sz, h):
        yy, layer = 0.0, 0
        while yy < h - 0.05:
            sh = R.uniform(0.16, 0.24)
            along = sx >= sz
            Ltot = sx if along else sz
            p = -Ltot / 2 + (0.1 if layer % 2 else 0)
            while p < Ltot / 2 - 0.05:
                ln = min(R.uniform(0.25, 0.42), Ltot / 2 - p)
                c = p + ln / 2
                sxx, szz = (ln, sz) if along else (sx, ln)
                r = rock(1.0, flat=1.0, seed=R.random() * 50, tile=4.0, sub=2)
                for v in r.verts:
                    v.co = Vector((v.co.x * sxx * 0.55, v.co.y * sh * 0.6, v.co.z * szz * 0.55))
                m.add(r, 2, M=at(cx + (c if along else 0), yy + sh / 2, cz + (0 if along else c), ry=R.uniform(-0.08, 0.08)))
                p += ln + 0.01
            yy += sh * 0.92
            layer += 1
    wall(0, -RAD * 0.78, LEN - 0.6, 0.45, H0 + 0.1)
    for s in (-1, 1):
        wall(s * (LEN / 2 - 0.5), -RAD * 0.35, 0.4, 1.4, H0 + 0.1)
    return m.obj('barca_rovesciata', [M['scafo'], M['catrame'], M['sassi'], M['pali']])


def materials(res):
    return {
        'assi': C.pbr_material('assi', 'old_planks_02', res),
        'travi': C.pbr_material('travi', 'wood_planks_grey', res),
        'pali': C.pbr_material('pali', 'wood_planks_grey', res),
        'scafo': C.pbr_material('scafo', 'wood_planks_grey', res),
        'ferro': C.pbr_material('ferro', 'rusty_metal_02', res, metallic=0.35),
        'sassi': C.pbr_material('sassi', 'coast_land_rocks_01', res),
        'corda': plain('corda', (0.36, 0.28, 0.17), 0.95),
        'canna': plain('canna', (0.32, 0.22, 0.12), 0.55),
        'catrame': plain('catrame', (0.025, 0.02, 0.016), 0.7),
        'chiodi': plain('chiodi', (0.07, 0.05, 0.04), 0.75, metal=0.3),   # teste di chiodo arrugginite, quasi a filo del legno
        'vetro': plain('vetro', (0.9, 0.75, 0.5), 0.2, emit=(1.0, 0.72, 0.38), strength=3.0),
        'rete': net_material(),
    }


def shade(o, angle=0.7):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=angle, keep_sharp_edges=True)


TIERS = [('splendida', 2048, 1024), ('leggera', 1024, 512)]   # Ultra usa i file di Splendida


def main():
    C.reset_scene()
    out = C.out_dir()
    M = materials(TIERS[0][1])
    pontile, n = build_pontile(M)
    objs = [pontile, build_pali(M), build_barca(M), build_oggetti(M), build_riva(M), build_barca_rovesciata(M)]
    wet = {'pontile': 0.25, 'pali': 0.3, 'barca_traghettatore': -0.12, 'oggetti': -1, 'riva': 0.06, 'barca_rovesciata': 0.15}
    # le due barche sono in coordinate locali, entrambe all'origine: per la cottura si allontanano,
    # altrimenti l'occlusione dell'una sporca l'altra (i muretti della Retaia dentro la barca)
    away = {'barca_traghettatore': (600, 0, 0), 'barca_rovesciata': (-600, 0, 0)}
    for o in objs:
        o.location = away.get(o.name, (0, 0, 0))
    for o in objs:
        shade(o)
        C.bake_masks(o, TIERS[0][2], wet_line=TO_BL_z(wet[o.name]), samples=int(os.environ.get('MOLO_SAMPLES', '24')))
        print('MASCHERE', o.name, len(o.data.polygons))
    for o in objs:
        o.location = (0, 0, 0)
    lods = []
    for o in objs:
        lods += C.make_lods(o)
    sizes = {}
    for tier, tex, mres in TIERS:
        d = os.path.join(out, tier)
        for f in os.listdir(d) if os.path.isdir(d) else []:
            os.remove(os.path.join(d, f))
        p = C.export_glb(lods, os.path.join(d, 'molo.glb'), tex_res=tex, mask_res=mres)
        sizes[tier] = sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d))
    print('ASSI', n)
    print('PESI', {k: round(v / 1e6, 2) for k, v in sizes.items()})
    if os.environ.get('MOLO_RENDER'):
        render(lods, os.environ['MOLO_RENDER'])


def render(lods, path):
    """Un'occhiata dalla veduta molo1 (shared/vedute.js), prima di provarlo nel gioco."""
    sc = bpy.context.scene
    for o in lods:
        o.hide_render = not o.name.endswith('_LOD0')
    g = lambda x, y, z: Vector((x, -z, y))
    for o in lods:
        if o.name.startswith('barca_traghettatore'):
            o.location = g(2.6, 0.0, 97.0); o.rotation_euler = (0, 0, 0.1)
        if o.name.startswith('barca_rovesciata'):
            o.location = g(-13.0, 0.6, 89.0); o.rotation_euler = (0, 0, 1.25)
        if o.name.startswith('riva'):
            o.location = g(0, 0.9, 0)
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0))
    acqua = bpy.context.active_object
    acqua.data.materials.append(plain('acqua_prova', (0.05, 0.08, 0.08), 0.08))
    bpy.ops.mesh.primitive_plane_add(size=1, location=g(0, 0.45, 75))
    sab = bpy.context.active_object; sab.scale = (40, 30, 1); sab.rotation_euler = (0.03, 0, 0)
    sab.data.materials.append(plain('sabbia_prova', (0.32, 0.27, 0.2), 0.95))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.location = g(0.6, 2.2, 83.5)
    d = g(0, 1.0, 100) - cam.location
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 28
    sc.camera = cam
    sun = bpy.data.objects.new('sole', bpy.data.lights.new('sole', 'SUN'))
    sc.collection.objects.link(sun)
    sun.data.energy = 2.2; sun.data.angle = 0.2
    sun.rotation_euler = (math.radians(62), 0, math.radians(200))
    w = bpy.data.worlds.new('cielo'); w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.6, 0.66, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.8
    sc.world = w
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = 960, 540
    sc.view_settings.view_transform = 'AgX'
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('RENDER', path)


def TO_BL_z(y):
    return y   # la quota del gioco (y) è la Z di Blender: le maschere usano la Z del mondo


if __name__ == '__main__':
    main()

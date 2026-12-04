# =====================================================================
#  LA PIPELINE BLENDER DA SCRIPT (si lancia con run.sh, senza finestra)
#  Materiali dalle texture scansionate (Poly Haven, CC0), maschere
#  precalcolate (occlusione, spigoli, linea bagnata, alghe), livelli di
#  dettaglio, esportazione GLB con Draco e WebP.
#  Blender ha Z in alto; l'esportatore glTF gira gli assi (Y in alto nel gioco).
# =====================================================================
import os
import sys
import glob
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TEX = os.path.join(ROOT, 'assets-src', 'polyhaven')
CACHE = os.path.join(ROOT, 'assets-src', 'cache')


def out_dir():
    """La cartella dopo «--» sulla riga di comando (run.sh la passa sempre)."""
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    d = os.path.abspath(argv[0] if argv else os.path.join(ROOT, 'out'))
    os.makedirs(d, exist_ok=True)
    return d


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    return sc


# --- TEXTURE ---------------------------------------------------------
def _resized(path, res):
    """La texture alla risoluzione chiesta, salvata una volta in assets-src/cache."""
    os.makedirs(CACHE, exist_ok=True)
    base = os.path.splitext(os.path.basename(path))[0]
    dst = os.path.join(CACHE, f'{base}_{res}.png')
    if not os.path.exists(dst):
        img = bpy.data.images.load(path, check_existing=False)
        if img.size[0] > res:
            img.scale(res, res)
        img.filepath_raw = dst
        img.file_format = 'PNG'
        img.save()
        bpy.data.images.remove(img)
    return bpy.data.images.load(dst, check_existing=True)


def _find(tex_dir, key):
    hits = sorted(glob.glob(os.path.join(tex_dir, f'*_{key}_*.jpg')) + glob.glob(os.path.join(tex_dir, f'*_{key}_*.png')))
    return hits[0] if hits else None


def pbr_material(name, tex_dir, res, metallic=0.0):
    """Principled BSDF con colore, rilievo (normal GL) e ruvidità scansionati.
    tex_dir: cartella Poly Haven (es. TEX/old_planks_02), o solo il nome dell'asset.
    Le UV 0 le dà il modello, in metri diviso la misura della tessera."""
    if not os.path.isabs(tex_dir):
        tex_dir = os.path.join(TEX, tex_dir)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Metallic'].default_value = metallic
    x = -700
    diff = _find(tex_dir, 'diff')
    if diff:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = _resized(diff, res); n.location = (x, 300)
        nt.links.new(n.outputs['Color'], bsdf.inputs['Base Color'])
    rough = _find(tex_dir, 'rough')
    if rough:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = _resized(rough, res); n.location = (x, 0)
        n.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(n.outputs['Color'], bsdf.inputs['Roughness'])
    nor = _find(tex_dir, 'nor_gl')
    if nor:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = _resized(nor, res); n.location = (x, -300)
        n.image.colorspace_settings.name = 'Non-Color'
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.location = (x + 300, -300); nm.uv_map = 'UVMap'
        nt.links.new(n.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    return m


# --- MASCHERE PRECALCOLATE -------------------------------------------
def _mask_uv(obj):
    """Seconda UV, senza sovrapposizioni, solo per le maschere."""
    me = obj.data
    if 'masks' not in me.uv_layers:
        me.uv_layers.new(name='masks')
    me.uv_layers.active = me.uv_layers['masks']
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(island_margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')


def _emission_bake(obj, img, build):
    """Cuoce in img l'emissione costruita da build(nt) -> socket colore, sulle UV 'masks'."""
    bm = bpy.data.materials.new('_bake'); bm.use_nodes = True
    nt = bm.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(build(nt), em.inputs['Color'])
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    tgt = nt.nodes.new('ShaderNodeTexImage'); tgt.image = img
    nt.nodes.active = tgt
    keep = [s.material for s in obj.material_slots]
    if not obj.material_slots:
        obj.data.materials.append(bm)
    for s in obj.material_slots:
        s.material = bm
    bpy.ops.object.bake(type='EMIT', margin=4)
    for s, m in zip(obj.material_slots, keep):
        s.material = m
    if not keep:
        obj.data.materials.clear()
    bpy.data.materials.remove(bm)


def _smooth(nt, sock, a, b):
    r = nt.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.clamp = True
    r.inputs['From Min'].default_value = a; r.inputs['From Max'].default_value = b
    nt.links.new(sock, r.inputs['Value'])
    return r.outputs['Result']


def bake_masks(obj, res, wet_line=0.35, samples=24):
    """Una texture RGBA sulle UV 'masks': R occlusione, G spigoli, B bagnato, A = 1 - 0,75 · alghe.
    (A non scende mai a zero: il WebP butta il colore sotto i pixel del tutto trasparenti.)
    wet_line: quota (m, Z del mondo) fin dove arriva l'acqua; sotto è bagnato, appena sotto le alghe.
    Restituisce l'immagine (anche in obj['masks'], che l'esportazione salva accanto al GLB)."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    _mask_uv(obj)
    img = bpy.data.images.new(f'{obj.name}_masks', res, res, alpha=True, float_buffer=False)
    img.colorspace_settings.name = 'Non-Color'
    alg = bpy.data.images.new(f'{obj.name}_alghe', res, res, alpha=False, float_buffer=False)

    def rgb(nt):
        ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.samples = 16; ao.inputs['Distance'].default_value = 0.6
        geo = nt.nodes.new('ShaderNodeNewGeometry')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Position'], sep.inputs['Vector'])
        curv = _smooth(nt, geo.outputs['Pointiness'], 0.45, 0.62)
        wet = nt.nodes.new('ShaderNodeMath'); wet.operation = 'SUBTRACT'; wet.inputs[0].default_value = 1.0
        nt.links.new(_smooth(nt, sep.outputs['Z'], wet_line - 0.05, wet_line + 0.25), wet.inputs[1])
        comb = nt.nodes.new('ShaderNodeCombineColor')
        nt.links.new(ao.outputs['AO'], comb.inputs[0])
        nt.links.new(curv, comb.inputs[1])
        nt.links.new(wet.outputs[0], comb.inputs[2])
        return comb.outputs['Color']

    def algae(nt):
        geo = nt.nodes.new('ShaderNodeNewGeometry')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Position'], sep.inputs['Vector'])
        low = nt.nodes.new('ShaderNodeMath'); low.operation = 'SUBTRACT'; low.inputs[0].default_value = 1.0
        nt.links.new(_smooth(nt, sep.outputs['Z'], wet_line - 0.35, wet_line - 0.02), low.inputs[1])
        noise = nt.nodes.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 9.0; noise.inputs['Detail'].default_value = 6.0
        nt.links.new(geo.outputs['Position'], noise.inputs['Vector'])
        patch = _smooth(nt, noise.outputs['Fac'], 0.42, 0.62)
        mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
        nt.links.new(low.outputs[0], mul.inputs[0]); nt.links.new(patch, mul.inputs[1])
        return mul.outputs[0]

    _emission_bake(obj, img, rgb)
    _emission_bake(obj, alg, algae)
    px = list(img.pixels); pa = alg.pixels[:]
    px[3::4] = [1.0 - 0.75 * a for a in pa[0::4]]
    img.pixels[:] = px
    img.update()
    bpy.data.images.remove(alg)
    print('MASCHERA', obj.name, [round(sum(px[c::4]) / (res * res), 3) for c in range(4)], 'uv', len(obj.data.uv_layers), [l.name for l in obj.data.uv_layers])
    obj.data.uv_layers.active = obj.data.uv_layers[0]   # la UV delle texture resta quella attiva
    obj['masks'] = img.name
    return img


# --- LIVELLI DI DETTAGLIO --------------------------------------------
def make_lods(obj, ratios=(1, 0.45, 0.15)):
    """[obj_LOD0, obj_LOD1, ...]: copie semplificate (Decimate applicato). Nel GLB il gioco le trova per nome."""
    base = obj.name
    obj.name = f'{base}_LOD0'
    out = [obj]
    dg = bpy.context.evaluated_depsgraph_get()
    for i, r in enumerate(ratios[1:], start=1):
        o = obj.copy(); o.data = obj.data.copy(); o.name = f'{base}_LOD{i}'
        bpy.context.collection.objects.link(o)
        mod = o.modifiers.new('dec', 'DECIMATE'); mod.ratio = r; mod.use_collapse_triangulate = True
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        o.modifiers.remove(mod)
        old = o.data; o.data = me; bpy.data.meshes.remove(old)
        for k in ('masks',):
            if k in obj:
                o[k] = obj[k]
        out.append(o)
    return out


# --- ESPORTAZIONE ----------------------------------------------------
def export_glb(objs, path, tex_res, draco=True, image_format='WEBP', quality=82, mask_res=None):
    """GLB con solo gli oggetti dati. Texture ridotte a tex_res; le maschere precalcolate
    finiscono accanto al GLB come <nome>.webp (il nome è negli extras dell'oggetto)."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    seen = set()
    for o in objs:
        for s in o.material_slots:
            if not s.material or not s.material.use_nodes:
                continue
            for n in s.material.node_tree.nodes:
                if n.type == 'TEX_IMAGE' and n.image and n.image.name not in seen:
                    seen.add(n.image.name)
                    if n.image.size[0] > tex_res:
                        n.image.scale(tex_res, tex_res)
    masks = {o['masks'] for o in objs if 'masks' in o}
    for name in masks:
        img = bpy.data.images[name]
        mr = mask_res or tex_res
        if img.size[0] > mr:
            img.scale(mr, mr)
        img.filepath_raw = os.path.join(os.path.dirname(path), f'{name}.webp')
        img.file_format = 'WEBP'
        bpy.context.scene.render.image_settings.quality = quality
        img.save()
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_extras=True, export_texcoords=True, export_normals=True,
        export_image_format=image_format, export_image_quality=quality,
        export_draco_mesh_compression_enable=draco, export_draco_mesh_compression_level=6,
        export_materials='EXPORT', export_animations=False,
    )
    return path


# --- L'ATLANTE DELLA STANZA (per le finestre con l'interior mapping) ---
# Sei riquadri quadrati in un'immagine 3 × 2: colonna i % 3, riga i // 3 contata dall'ALTO
# dell'immagine. Dentro ogni riquadro l'alto dell'immagine è l'alto della telecamera.
# Coordinate della bottega (gioco: y in alto, porta e finestre verso +z), scatola W × H × D
# con il centro del pavimento nell'origine. Ogni faccia è ripresa dal centro della scatola
# (0, H/2, 0), con l'inquadratura che copre esattamente la faccia:
#   0 fondo     (z = -D/2)  guarda -z, alto +y   u: x da -W/2 a +W/2    v: y da 0 a H
#   1 sinistra  (x = -W/2)  guarda -x, alto +y   u: z da +D/2 a -D/2    v: y da 0 a H
#   2 destra    (x = +W/2)  guarda +x, alto +y   u: z da -D/2 a +D/2    v: y da 0 a H
#   3 pavimento (y = 0)     guarda -y, alto -z   u: x da -W/2 a +W/2    v: z da +D/2 a -D/2
#   4 soffitto  (y = H)     guarda +y, alto +z   u: x da -W/2 a +W/2    v: z da -D/2 a +D/2
#   5 mezzo: i mobili staccati dai muri, ripresi di fronte (ortografica, guarda -z),
#     u: x da -W/2 a +W/2, v: y da 0 a H, trasparenza in A. Nei riquadri 0-4 non ci sono.
ATLAS_TILES = ('fondo', 'sinistra', 'destra', 'pavimento', 'soffitto', 'mezzo')


def _bl(v):
    """Un vettore del gioco (x, y, z) negli assi di Blender (x, -z, y)."""
    from mathutils import Vector
    return Vector((v[0], -v[2], v[1]))


def render_room_atlas(scene, size, path, room=(8.0, 3.8, 7.0), mid=(), samples=64, exposure=0.0):
    """Riprende la stanza in sei riquadri size × size e salva l'atlante WebP in path.
    Le luci le mette chi chiama (lampade calde, non il giorno). mid: gli oggetti del riquadro 5.
    Restituisce l'immagine (RGBA, size·3 × size·2)."""
    import math
    import numpy as np
    from mathutils import Matrix
    W, H, D = room
    sc = scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = exposure
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    cam = bpy.data.objects.new('_atlante', bpy.data.cameras.new('_atlante'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.sensor_fit = 'HORIZONTAL'
    cam.data.clip_start = 0.01
    c = (0.0, H / 2, 0.0)
    #        nome        avanti          alto           distanza  larghezza  altezza
    faces = [('fondo', (0, 0, -1), (0, 1, 0), D / 2, W, H),
             ('sinistra', (-1, 0, 0), (0, 1, 0), W / 2, D, H),
             ('destra', (1, 0, 0), (0, 1, 0), W / 2, D, H),
             ('pavimento', (0, -1, 0), (0, 0, -1), H / 2, W, D),
             ('soffitto', (0, 1, 0), (0, 0, 1), H / 2, W, D)]
    mids = set(mid)
    others = [o for o in sc.objects if o.type == 'MESH' and o not in mids]
    tmp = os.path.join(CACHE, '_atlante')
    os.makedirs(tmp, exist_ok=True)
    big = np.zeros((size * 2, size * 3, 4), dtype=np.float32)

    def shot(i, pos, fwd, up, w, h):
        f, u, p0 = _bl(fwd).normalized(), _bl(up).normalized(), _bl(pos)
        r = f.cross(u)
        cam.matrix_world = Matrix((
            (r.x, u.x, -f.x, p0.x), (r.y, u.y, -f.y, p0.y), (r.z, u.z, -f.z, p0.z), (0, 0, 0, 1)))
        sc.render.pixel_aspect_x, sc.render.pixel_aspect_y = (w / h, 1.0) if w >= h else (1.0, h / w)
        p = os.path.join(tmp, f'{i}.png')
        sc.render.filepath = p
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(p, check_existing=False)
        px = np.array(img.pixels[:], dtype=np.float32).reshape(size, size, 4)   # dal basso
        bpy.data.images.remove(img)
        row, col = i // 3, i % 3
        y0 = size * (1 - row)                     # le righe di Blender partono dal basso
        big[y0:y0 + size, col * size:(col + 1) * size] = px

    # le cinque facce: i mobili del riquadro 5 non si vedono (ma fanno ombra)
    sc.render.film_transparent = False
    for o in mids:
        o.visible_camera = False
    cam.data.type = 'PERSP'
    for i, (name, fwd, up, dist, w, h) in enumerate(faces):
        cam.data.angle = 2 * math.atan(w / 2 / dist)
        shot(i, c, fwd, up, w, h)
    for o in mids:
        o.visible_camera = True
    # il riquadro di mezzo: solo i mobili staccati, su fondo trasparente
    sc.render.film_transparent = True
    for o in others:
        o.visible_camera = False
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = W
    shot(5, (0.0, H / 2, D / 2 + 1.0), (0, 0, -1), (0, 1, 0), W, H)
    for o in others:
        o.visible_camera = True
    big[size:, :, 3] = 1.0              # riga in alto (fondo, sinistra, destra): opaca
    big[:size, :2 * size, 3] = 1.0      # pavimento e soffitto: opachi; il riquadro 5 tiene la sua trasparenza
    out = bpy.data.images.new(os.path.splitext(os.path.basename(path))[0], size * 3, size * 2, alpha=True)
    out.pixels[:] = big.ravel()
    out.filepath_raw = path
    out.file_format = 'WEBP'
    sc.render.image_settings.quality = 82
    out.save()
    bpy.data.objects.remove(cam)
    sc.render.pixel_aspect_x = sc.render.pixel_aspect_y = 1.0
    print('ATLANTE', path, out.size[:])
    return out

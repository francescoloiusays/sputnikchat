# Prova della pipeline: un cubo smussato con le assi scansionate, le maschere e tre livelli di dettaglio.
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
import bpy
import common as C

C.reset_scene()
out = C.out_dir()
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.5))
cubo = bpy.context.active_object; cubo.name = 'cubo'
bev = cubo.modifiers.new('bevel', 'BEVEL'); bev.width = 0.04; bev.segments = 3
sub = cubo.modifiers.new('sub', 'SUBSURF'); sub.levels = 2
bpy.ops.object.convert(target='MESH')
cubo.data.materials.append(C.pbr_material('assi', 'old_planks_02', 512))
m = C.bake_masks(cubo, 256, wet_line=0.3, samples=8)
px = m.pixels[:]; print('MEDIE', [round(sum(px[c::4]) / (len(px) // 4), 3) for c in range(4)])
lods = C.make_lods(cubo)
C.export_glb(lods, os.path.join(out, 'prova_cubo.glb'), tex_res=512)
print('OK', [o.name for o in lods], [len(o.data.polygons) for o in lods])

# Pipeline Blender da script

Modelli costruiti da script Python, senza aprire Blender. Blender 5.3.

```bash
bash tools/blender/run.sh tools/blender/prova_cubo.py out/prova
node tools/blender/check_glb.mjs out/prova/prova_cubo.glb 3
```

`run.sh` usa `BLENDER` dall'ambiente, oppure `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`.

## common.py

- `pbr_material(name, tex_dir, res)`: colore, ruvidità e rilievo (normal GL) da una cartella Poly Haven in `assets-src/polyhaven/`. Le texture ridotte restano in `assets-src/cache/`.
- `bake_masks(obj, res, wet_line)`: una texture RGBA sulla seconda UV (`masks`): R occlusione, G spigoli, B bagnato (sotto `wet_line`), A = 1 − 0,75 · alghe (mai trasparente: il WebP perderebbe i colori). Viene salvata accanto al GLB come `<oggetto>_masks.webp`; il nome è negli `extras` del nodo.
- `make_lods(obj, ratios=(1, 0.45, 0.15))`: `<nome>_LOD0`, `_LOD1`, `_LOD2`.
- `export_glb(objs, path, tex_res)`: GLB con Draco e texture WebP.

## Texture

CC0 da Poly Haven, in `assets-src/` (fuori dal repository). Nel gioco arrivano solo dentro i GLB, ridotte e compresse.

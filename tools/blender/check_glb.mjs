// Legge l'intestazione e il JSON di un GLB: quante mesh, Draco, immagini WebP.
// uso: node check_glb.mjs file.glb [mesh_attese]
import fs from 'fs';
const [file, want] = process.argv.slice(2);
const b = fs.readFileSync(file);
if (b.readUInt32LE(0) !== 0x46546C67) { console.error('non è un GLB'); process.exit(1); }
const len = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
const meshes = (j.meshes || []).length, draco = (j.extensionsUsed || []).includes('KHR_draco_mesh_compression');
const webp = (j.images || []).filter(i => i.mimeType === 'image/webp').length;
const uv1 = (j.meshes || []).some(m => m.primitives.some(p => 'TEXCOORD_1' in p.attributes));
const r = { bytes: b.length, meshes, nodes: (j.nodes || []).map(n => n.name), draco, webp, images: (j.images || []).length, uv1, extras: (j.nodes || []).filter(n => n.extras).map(n => n.extras) };
console.log(JSON.stringify(r));
const ok = draco && webp > 0 && (!want || meshes === +want);
process.exit(ok ? 0 : 1);

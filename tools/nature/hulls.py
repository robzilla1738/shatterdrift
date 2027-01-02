"""Light solid shapes of the stone kit for the physics. usage: blender-python hulls.py public/nature/rocks.glb src/world/hulls.ts   (run after rocks.py)"""
import sys, json, re, bpy, bmesh, subprocess, tempfile, os
src, out = sys.argv[1:3]; WANT = {'outcrop': 70, 'boulder': 26, 'scan': 34, 'tooth': 24, 'shard': 24, 'crag': 84}
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); res = {}
for o in sorted((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: o.name):
    k = re.match(r'^(([a-z]+)\d)_1$', o.name)
    if not k or k[2] not in WANT: continue
    m = o.data.copy(); m.transform(o.matrix_world); b = bmesh.new(); b.from_mesh(m); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-3); b.to_mesh(m); b.free(); q = bpy.data.objects.new('q', m); bpy.context.collection.objects.link(q); bpy.context.view_layer.objects.active = q
    d = q.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, WANT[k[2]] / len(m.polygons)); d.use_collapse_triangulate = True
    e = q.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); v = [round(c * 100) for p in e.vertices for c in (p.co.x, p.co.z, -p.co.y)]; res[k[1]] = [v, [i for t in e.loop_triangles for i in t.vertices]]; print(k[1], len(e.loop_triangles))
with open(out, 'w') as f: f.write('// Made by tools/nature/hulls.py: for each stone of the kit its corners in centimetres, then its triangles.\nexport const HULLS: Record<string, [number[], number[]]> = {\n' + ''.join(f'  {k}: {json.dumps(v, separators=(",", ":"))},\n' for k, v in res.items()) + '}\n')

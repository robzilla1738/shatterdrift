"""Puts freshly made rocks into the kit without making all of it again. usage: blender-python join.py <kit.glb, not packed> <new.glb...> <out.glb>
Unpack first: npx gltf-transform copy public/nature/rocks.glb plain.glb. Pack after with the meshopt line of docs/NATURE.md, then run hulls.py."""
import sys, bpy
*src, out = sys.argv[1:]; bpy.ops.wm.read_factory_settings(use_empty=True); have = {}
for f in src:
    bpy.ops.import_scene.gltf(filepath=f)
    for o in [o for o in bpy.data.objects if not o.get('seen')]:
        if o.type != 'MESH': continue
        n = o.name.split('.')[0]; o['seen'] = 1
        if n in have: bpy.data.objects.remove(have[n])
        have[n] = o; o.name = n; o.data.name = n; o.data.materials.clear(); a = o.data.color_attributes; a.active_color = a[0]
for o in bpy.data.objects: o.select_set(o.type == 'MESH')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_normals=True, export_texcoords=False, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_yup=True, use_selection=True); print(len(have), 'meshes')

"""Contact sheet of rocks.glb. usage: blender-python sheet.py in.glb out.png [lod]"""
import sys, bpy, math
g, o = sys.argv[1:3]; lod = sys.argv[3] if len(sys.argv) > 3 else '0'
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=g); S = bpy.context.scene; i = 0
for ob in sorted(S.objects, key=lambda x: x.name):
    if not ob.name.endswith('_' + lod): ob.hide_render = True; continue
    k = 3.2 / max(ob.dimensions); ob.scale = (k, k, k); ob.location = (i % 7 * 4, 0, -(i // 7) * 4); i += 1
m = bpy.data.materials.new('a'); m.use_nodes = True; n = m.node_tree; a = n.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; s = n.nodes.new('ShaderNodeSeparateColor'); n.links.new(a.outputs[0], s.inputs[0]); r = n.nodes.new('ShaderNodeCombineColor')
e = n.nodes.new('ShaderNodeMath'); e.operation = 'MULTIPLY_ADD'; e.inputs[1].default_value = .5; e.inputs[2].default_value = .25; n.links.new(s.outputs[1], e.inputs[0]); mu = n.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; n.links.new(e.outputs[0], mu.inputs[0]); n.links.new(s.outputs[0], mu.inputs[1])
for k in range(3): n.links.new(mu.outputs[0], r.inputs[k])
b = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .9; n.links.new(r.outputs[0], b.inputs['Base Color'])
for ob in S.objects:
    if ob.type == 'MESH': ob.data.materials.clear(); ob.data.materials.append(m)
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = 29; c.location = (12, -40, 10); rows = -(-i // 7); c.rotation_euler = (math.radians(75), 0, 0); c.location = (12, -40, 40 * math.tan(math.radians(15)) - (rows - 1) * 2 + 1.5)
l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 4; l.rotation_euler = (.7, .5, .3); S.collection.objects.link(l); w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .42, .55, 1); S.world = w
S.render.engine = 'CYCLES'; S.cycles.samples = 12; S.cycles.use_denoising = False; S.render.resolution_x = 1400; S.render.resolution_y = 200 * rows + 40; S.render.filepath = o; bpy.ops.render.render(write_still=True)

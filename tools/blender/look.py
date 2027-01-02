"""Quick clay or textured pictures straight from Blender (Cycles), several views in one sheet."""
import bpy, math
import numpy as np
def clear(): bpy.ops.wm.read_factory_settings(use_empty=True)
def to_obj(name, V, F, uv=None, img=None, col=(.7, .68, .66), smooth=True):
    m = bpy.data.meshes.new(name); m.from_pydata([(p[0], -p[2], p[1]) for p in V], [], [[int(i) for i in f if i >= 0] for f in F]); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    if smooth: m.polygons.foreach_set('use_smooth', [True]*len(m.polygons))
    M = bpy.data.materials.new(name); M.use_nodes = True; b = M.node_tree.nodes.get('Principled BSDF'); b.inputs['Roughness'].default_value = .7; b.inputs['Base Color'].default_value = (*col, 1)
    if uv is not None: l = m.uv_layers.new(name='uv'); l.data.foreach_set('uv', np.concatenate([uv[k][:len([i for i in f if i >= 0])] for k, f in enumerate(F)]).ravel())
    if img: t = M.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img) if isinstance(img, str) else img; M.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    m.materials.append(M); return o
def shoot(out, views, size=(420, 620), samples=24, ortho=None, sun=(50, 0, 35)):
    """views: list of (yaw degrees, height, distance, centre, fov). yaw 0 faces the figure, 180 is behind it. Writes one sheet."""
    s = bpy.context.scene
    try: bpy.ops.preferences.addon_enable(module='cycles')
    except Exception: pass
    s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = False; s.cycles.max_bounces = 2; s.render.resolution_x, s.render.resolution_y = size; s.view_settings.view_transform = 'Standard'
    if not s.world: s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True; bg = s.world.node_tree.nodes.get('Background') or s.world.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (.55, .62, .75, 1); bg.inputs[1].default_value = .7
    L = bpy.data.lights.new('sun', 'SUN'); L.energy = 2.6; L.angle = .05; lo = bpy.data.objects.new('sun', L); bpy.context.collection.objects.link(lo); C = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', C); bpy.context.collection.objects.link(co); s.camera = co; P = []
    for k, (yaw, up, dist, c, fov) in enumerate(views):
        a = math.radians(yaw); d = np.array([math.sin(a), up, math.cos(a)]); p = np.array(c)+d*dist; import mathutils
        co.location = (p[0], -p[2], p[1]); t = mathutils.Vector((c[0], -c[2], c[1])); co.rotation_euler = (t-co.location).to_track_quat('-Z', 'Y').to_euler(); C.angle = math.radians(fov); lo.rotation_euler = (math.radians(sun[0]), 0, math.radians(yaw+sun[2])); f = f'{out}.{k}.png'; s.render.filepath = f; bpy.ops.render.render(write_still=True); P.append(f)
    import os, subprocess; subprocess.run(['python3', '-c', 'import sys;from PIL import Image;I=[Image.open(f).convert("RGB") for f in sys.argv[2:]];W=sum(i.width for i in I);o=Image.new("RGB",(W,I[0].height));x=0\nfor i in I: o.paste(i,(x,0));x+=i.width\no.save(sys.argv[1])', out]+P); [os.remove(f) for f in P]

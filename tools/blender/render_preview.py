"""Render lembar preview semua model di rapirapi.glb.

  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python tools/blender/render_preview.py -- assets/models/rapirapi.glb docs/models_preview.png
"""
import bpy
import math
import sys

a = sys.argv[sys.argv.index('--') + 1:]
GLB, OUT = a[0], a[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
only = set(a[2].split(',')) if len(a) > 2 else None
props = {'truk', 'palet', 'rakgudang'}
if only:
    for o in objs:
        if o.name not in only:
            bpy.data.objects.remove(o)
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
items = [o for o in objs if o.name not in props]
x = 0.0
for o in items:  # deret produk, diskalakan biar kebaca
    w = max(o.dimensions.x, 0.05)
    s = 1.0 if o.dimensions.z > 0.5 else 2.2
    o.scale = (s, s, s)
    o.location = (x + w * s / 2, 0, 0)
    o.rotation_euler = (0, 0, 0)
    x += w * s + 0.35
for i, n in enumerate(['palet', 'rakgudang', 'truk']):
    o = bpy.context.scene.objects.get(n)
    if o and o.name in bpy.data.objects:
        o.location = (2 + i * 4.2, 3.2, 0)
        o.rotation_euler = (0, 0, math.radians(90) if n == 'truk' else 0)
bpy.ops.mesh.primitive_plane_add(size=60, location=(x / 2, 2, 0))
fl = bpy.data.materials.new('lantai'); fl.use_nodes = True
fl.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.75, 0.72, 0.66, 1)
bpy.context.object.data.materials.append(fl)
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(55), math.radians(10), math.radians(-35)))
bpy.context.object.data.energy = 3.5
cx = x / 2
bpy.ops.object.camera_add(location=(cx, -13.5, 7.5), rotation=(math.radians(66), 0, 0))
s = bpy.context.scene
s.camera = bpy.context.object
s.camera.data.lens = 38
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.85, 0.9, 1, 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
s.render.engine = 'BLENDER_EEVEE'
s.render.resolution_x, s.render.resolution_y = 1600, 760
s.render.filepath = OUT
s.view_settings.view_transform = 'AgX'
bpy.ops.render.render(write_still=True)
print('RENDERED', OUT)

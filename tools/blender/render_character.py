"""Render preview karakter GLB dalam beberapa pose (depan & samping).

  Blender --background --python tools/blender/render_character.py -- in.glb out.png [Idle:1:depan,Walk:9:samping,...]
Karakter MPFB menghadap +Y di Blender (= -Z di Godot).
"""
import bpy
import math
import sys

a = sys.argv[sys.argv.index('--') + 1:]
GLB, OUT = a[0], a[1]
spec = a[2] if len(a) > 2 else 'Idle:1:depan,Talk:12:depan,Walk:9:samping,Walk:25:samping,Carry:9:samping,Work:9:samping,Sit:1:samping'
poses = [p.split(':') for p in spec.split(',')]
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
F = 200
for i, (act, fr, view) in enumerate(poses):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=GLB)
    new = [o for o in bpy.data.objects if o not in before]
    rig = next(o for o in new if o.type == 'ARMATURE')
    rig.location.x = i * 1.0
    rig.rotation_mode = 'XYZ'
    rig.rotation_euler = (0, 0, math.pi if view == 'depan' else -math.pi / 2)
    ad = rig.animation_data or rig.animation_data_create()
    ad.action = None
    for t in list(ad.nla_tracks):
        ad.nla_tracks.remove(t)
    actn = next((x for x in bpy.data.actions if x.name.split('.')[0].startswith(act)), None)
    if actn:
        tr = ad.nla_tracks.new()
        st = tr.strips.new(act, F - int(fr) + 1, actn)
        st.extrapolation = 'HOLD'
s.frame_set(F)
bpy.ops.mesh.primitive_plane_add(size=30, location=(len(poses) * 0.5, 0, 0))
fl = bpy.data.materials.new('lantai'); fl.use_nodes = True
fl.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.7, 0.68, 0.62, 1)
bpy.context.object.data.materials.append(fl)
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(45), 0, math.radians(200)))
bpy.context.object.data.energy = 3.2
cx = (len(poses) - 1) * 0.5
bpy.ops.object.camera_add(location=(cx, 6.5, 1.15), rotation=(math.radians(88), 0, math.radians(180)))
s.camera = bpy.context.object
s.camera.data.lens = 40
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.85, 0.9, 1, 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.8
s.render.engine = 'BLENDER_EEVEE'
s.render.resolution_x, s.render.resolution_y = 1600, 620
s.render.filepath = OUT
s.view_settings.view_transform = 'AgX'
bpy.ops.render.render(write_still=True)
print('RENDERED', OUT)

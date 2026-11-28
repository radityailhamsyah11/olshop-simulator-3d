"""Lineup semua karakter (pose Idle, tampak depan).
  Blender --background --python tools/blender/render_lineup.py -- godot/assets/characters out.png
"""
import bpy, math, sys, os
a = sys.argv[sys.argv.index('--') + 1:]
DIR, OUT = a[0], a[1]
order = ['player_m', 'player_f', 'ratna', 'darto', 'dodi', 'somad', 'lina', 'hendra', 'bayu', 'extra1', 'extra2', 'extra3', 'extra4']
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
for i, n in enumerate(order):
    p = os.path.join(DIR, n + '.glb')
    if not os.path.exists(p):
        continue
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=p)
    rig = next(o for o in bpy.data.objects if o not in before and o.type == 'ARMATURE')
    rig.rotation_mode = 'XYZ'; rig.rotation_euler = (0, 0, math.pi)
    rig.location.x = -i * 0.85
    ad = rig.animation_data or rig.animation_data_create()
    ad.action = None
    for t in list(ad.nla_tracks):
        ad.nla_tracks.remove(t)
    act = next((x for x in bpy.data.actions if x.name.startswith('Idle')), None)
    if act:
        ad.nla_tracks.new().strips.new('Idle', 1, act)
s.frame_set(1)
cx = -(len(order) - 1) * 0.85 / 2
bpy.ops.mesh.primitive_plane_add(size=40, location=(cx, 0, 0))
fl = bpy.data.materials.new('lantai'); fl.use_nodes = True
fl.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.72, 0.7, 0.64, 1)
bpy.context.object.data.materials.append(fl)
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(200))); bpy.context.object.data.energy = 3
bpy.ops.object.camera_add(location=(cx, 9.5, 1.3), rotation=(math.radians(88), 0, math.radians(180)))
s.camera = bpy.context.object; s.camera.data.lens = 34
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.86, 0.9, 1, 1)
s.render.engine = 'BLENDER_EEVEE'; s.render.resolution_x, s.render.resolution_y = 1800, 640
s.render.filepath = OUT; s.view_settings.view_transform = 'AgX'
bpy.ops.render.render(write_still=True); print('RENDERED', OUT)

"""Bikin karakter realistis (MPFB / MakeHuman, aset CC0) + animasi, ekspor GLB untuk Godot.

Butuh: Blender 5.x + ekstensi MPFB + paket aset CC0 (system assets, shirts01, pants01, shoes01, hair01).
Jalankan:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python tools/blender/build_characters.py -- godot/assets/characters [id1,id2,...]

Hasil: satu GLB per karakter (mesh proxy ringan + rig game_engine + animasi Idle/Walk/Carry/Talk/Sit).
"""
import bpy
import math
import os
import sys
from mathutils import Euler

from bl_ext.blender_org.mpfb.services.assetservice import AssetService
from bl_ext.blender_org.mpfb.services.humanservice import HumanService

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = args[0] if args else 'godot/assets/characters'
STYLE = os.environ.get('CHAR_STYLE', 'real')
ONLY = set(args[1].split(',')) if len(args) > 1 and args[1] else None
os.makedirs(OUT, exist_ok=True)
AssetService.update_all_asset_lists()


def frag(sub, label, typ='mhclo'):
    lst = AssetService.get_asset_list(sub, typ)
    if label not in lst:
        raise KeyError('%s: %s tidak ada' % (sub, label))
    return lst[label]['fragment']


def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


TEAL = '#0f766e'
# fenotipe: gender 0=perempuan 1=laki-laki. race campuran Asia dominan.
ASIA = {'asian': 0.8, 'caucasian': 0.1, 'african': 0.1}
CHARS = [
    dict(id='player_m', g=1, age=0.42, w=0.5, m=0.55, h=0.52, skin='Young asian male', hair='Short02', hair_c='#151010',
         clothes=[('Namuhekam male polo shirt', '#f4f4f1'), ('Toigo wool pants', '#bfa982'), ('Shoes02', None)], brows='Eyebrow001'),
    dict(id='player_f', g=0, age=0.42, w=0.48, m=0.45, h=0.45, skin='Young asian female', hair='Ponytail01', hair_c='#151010',
         clothes=[('Toigo basic tucked t-shirt', '#f4f4f1'), ('Toigo wool pants', '#bfa982'), ('Toigo flats', None)], brows='Eyebrow010'),
    dict(id='dodi', g=1, age=0.38, w=0.42, m=0.45, h=0.6, skin='Young asian male', hair='Short01', hair_c='#1d1410',
         clothes=[('Namuhekam male polo shirt', '#f4f4f1'), ('Toigo wool pants', '#bfa982'), ('Shoes01', None)], brows='Eyebrow003'),
    dict(id='ratna', g=0, age=0.62, w=0.55, m=0.45, h=0.42, skin='Middleage asian female', hair='Bob02', hair_c='#120d0b',
         clothes=[('Female elegantsuit01', '#1f2a44'), ('Toigo flats', None)], brows='Eyebrow008'),
    dict(id='darto', g=1, age=0.82, w=0.55, m=0.5, h=0.45, skin='Old asian male', hair='Short04', hair_c='#8a8a8a',
         clothes=[('Male worksuit01', '#1e2a4a'), ('Culturalibre male boots', None)], brows='Eyebrow006'),
    dict(id='somad', g=1, age=0.7, w=0.72, m=0.45, h=0.42, skin='Middleage asian male', hair='Short04', hair_c='#2a2a2a',
         clothes=[('Male casualsuit03', '#f2efe6'), ('Shoes05', None)], brows='Eyebrow005', peci=True),
    dict(id='lina', g=0, age=0.6, w=0.62, m=0.4, h=0.4, skin='Middleage asian female', hair='Bob01', hair_c='#140e0c',
         clothes=[('Toigo fisherman sweater', '#9d4b73'), ('Toigo harem pants', '#3f2a3a'), ('Toigo flats', None)], brows='Eyebrow009', hijab='#c2557f'),
    dict(id='hendra', g=1, age=0.62, w=0.6, m=0.45, h=0.5, skin='Middleage asian male', hair='Short03', hair_c='#171717',
         clothes=[('Male casualsuit02', '#5b6b7d'), ('Shoes04', None)], brows='Eyebrow002'),
    dict(id='bayu', g=1, age=0.36, w=0.45, m=0.5, h=0.55, skin='Young asian male', hair='Cortu short messy hair', hair_c='#1a1210',
         clothes=[('Elvs crude t-shirt male', '#d97706'), ('Cortu cargo pants', '#4b5563'), ('Shoes03', None)], brows='Eyebrow004'),
    dict(id='extra1', g=0, age=0.4, w=0.5, m=0.4, h=0.45, skin='Young asian female', hair='Toigo blunt bob', hair_c='#1a1410',
         clothes=[('Joepal crude t-shirt female', '#e5e7eb'), ('Toigo harem pants', '#334155'), ('Toigo ballet flats', None)], brows='Eyebrow011'),
    dict(id='extra2', g=1, age=0.55, w=0.6, m=0.5, h=0.5, skin='Middleage asian male', hair='Short02', hair_c='#1a1a1a',
         clothes=[('Male casualsuit05', '#2563eb'), ('Shoes06', None)], brows='Eyebrow001'),
    dict(id='extra3', g=0, age=0.5, w=0.55, m=0.4, h=0.42, skin='Middleage asian female', hair='Bob02', hair_c='#120d0b',
         clothes=[('Toigo basic tucked t-shirt', '#e9d5b5'), ('Toigo harem pants', '#1f2937'), ('Toigo ballet flats', None)], brows='Eyebrow012', hijab='#1f2937'),
    dict(id='extra4', g=1, age=0.85, w=0.5, m=0.4, h=0.42, skin='Old asian male', hair='Short01', hair_c='#9ca3af',
         clothes=[('Male casualsuit06', '#7c5a3c'), ('Shoes03', None)], brows='Eyebrow006', peci=True),
]


def solid_material(name, hexc, rough=0.85):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*lin(hexc), 1)
    bsdf.inputs['Roughness'].default_value = rough
    return m


def fix_materials(o, recolor=None, clip=False, tint=None):
    """recolor: ganti jadi material polos. clip: alpha clip (rambut/alis). selain itu: opaque."""
    for ms in o.material_slots:
        m = ms.material
        if not m:
            continue
        if recolor:
            ms.material = solid_material(m.name + '_seragam', recolor)
            continue
        if not m.use_nodes:
            continue
        nt = m.node_tree
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf:
            continue
        alpha_links = list(bsdf.inputs['Alpha'].links)
        if clip and alpha_links:
            src = alpha_links[0].from_socket
            nt.links.remove(alpha_links[0])
            gt = nt.nodes.new('ShaderNodeMath')
            gt.operation = 'GREATER_THAN'
            gt.inputs[1].default_value = 0.45
            nt.links.new(src, gt.inputs[0])
            nt.links.new(gt.outputs[0], bsdf.inputs['Alpha'])
            m.surface_render_method = 'DITHERED'
        else:
            for l in alpha_links:
                nt.links.remove(l)
            bsdf.inputs['Alpha'].default_value = 1.0
            m.surface_render_method = 'DITHERED'
        if tint:
            mix = next((n for n in nt.nodes if n.type in ('MIX_RGB', 'MIX')), None)
            img = next((n for n in nt.nodes if n.type == 'TEX_IMAGE'), None)
            if img:
                mul = nt.nodes.new('ShaderNodeMix')
                mul.data_type = 'RGBA'
                mul.blend_type = 'MULTIPLY'
                mul.inputs['Factor'].default_value = 1.0
                nt.links.new(img.outputs['Color'], mul.inputs['A'])
                mul.inputs['B'].default_value = (*[min(1, c * 2.2) for c in lin(tint)], 1)
                nt.links.new(mul.outputs['Result'], bsdf.inputs['Base Color'])


def head_bone_matrix(rig):
    b = rig.data.bones['head']
    return rig.matrix_world @ b.matrix_local, b.length


def add_head_item(rig, kind, hexc):
    """peci / hijab sederhana, ditempel ke tulang kepala."""
    mw, ln = head_bone_matrix(rig)
    head_pos = mw.translation
    up = (mw.to_3x3() @ __import__('mathutils').Vector((0, 1, 0))).normalized()
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*lin(hexc), 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.8
    objs = []
    if kind == 'peci':
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.098, depth=0.075, location=head_pos + up * (ln * 0.82))
        objs.append(bpy.context.object)
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=0.118, location=head_pos + up * (ln * 0.5))
        s = bpy.context.object
        s.scale = (1.0, 1.08, 1.12)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        import bmesh
        bm = bmesh.new(); bm.from_mesh(s.data)
        c0 = s.location
        kill = [f for f in bm.faces if (f.calc_center_median().y < -0.045 and -0.11 < f.calc_center_median().z < 0.075)]
        bmesh.ops.delete(bm, geom=kill, context='FACES')
        bm.to_mesh(s.data); bm.free()
        objs.append(s)
        bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.2, radius2=0.08, depth=0.22, location=head_pos - up * 0.02)
        objs.append(bpy.context.object)
    for o in objs:
        o.data.materials.append(m)
        for p in o.data.polygons:
            p.use_smooth = True
        o.parent = rig
        o.parent_type = 'BONE'
        o.parent_bone = 'head'
        o.matrix_parent_inverse = (rig.matrix_world @ rig.data.bones['head'].matrix_local @ __import__('mathutils').Matrix.Translation((0, ln, 0))).inverted()
    if kind == 'hijab':
        # hijab menutup rambut: sembunyikan rambut biar nggak tembus
        for c in rig.children_recursive:
            if c.type == 'MESH' and any(k in c.name.lower() for k in ('hair', 'bob', 'short0', 'ponytail', 'long0', 'toigo_blunt', 'cortu_short')):
                c.hide_set(True)
                c.hide_render = True
                c['skip_export'] = True


# ------------------------------------------------------------------ animasi prosedural
def key_pose(rig, frame, pose):
    for bname, (rx, ry, rz) in pose.items():
        pb = rig.pose.bones.get(bname)
        if not pb:
            continue
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = Euler((math.radians(rx), math.radians(ry), math.radians(rz)), 'XYZ')
        pb.keyframe_insert('rotation_euler', frame=frame)


def reset_pose(rig):
    for pb in rig.pose.bones:
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)


AX = 'x'  # sumbu ayun tulang game_engine (dicek lewat render)


def make_actions(rig):
    acts = {}

    def new_action(name, frames, fn, loop=True):
        reset_pose(rig)
        act = bpy.data.actions.new(name)
        rig.animation_data_create()
        rig.animation_data.action = act
        for f in range(0, frames + 1, 2):
            key_pose(rig, f + 1, fn(f / frames * 2 * math.pi, f / frames))
        act.use_fake_user = True
        acts[name] = act
        rig.animation_data.action = None
        return act

    AZ = 32  # rest pose A-pose: lengan diturunkan lagi lewat sumbu Z

    def base():
        return {'upperarm_l': [0, 0, -AZ], 'upperarm_r': [0, 0, AZ], 'lowerarm_l': [8, 0, 0], 'lowerarm_r': [8, 0, 0]}

    def idle(t, u):
        p = base()
        b = math.sin(t) * 1.2
        p['spine_02'] = [b, 0, 0]
        p['upperarm_l'][0] = b * 1.5
        p['upperarm_r'][0] = b * 1.5
        return p

    def walk(t, u):
        s = math.sin(t)
        c = math.cos(t)
        p = base()
        p.update({'thigh_l': [-s * 26, 0, 0], 'thigh_r': [s * 26, 0, 0],
                  'calf_l': [max(0, c) * 38 + 4, 0, 0], 'calf_r': [max(0, -c) * 38 + 4, 0, 0],
                  'spine_01': [0, s * 4, 0], 'pelvis': [0, -s * 4, 0]})
        p['upperarm_l'][0] = s * 20
        p['upperarm_r'][0] = -s * 20
        p['lowerarm_l'][0] = 14 + max(0, s) * 10
        p['lowerarm_r'][0] = 14 + max(0, -s) * 10
        return p

    def carry(t, u):
        p = walk(t, u)
        p['upperarm_l'] = [38, 0, -18]
        p['upperarm_r'] = [38, 0, 18]
        p['lowerarm_l'] = [72, 0, 0]
        p['lowerarm_r'] = [72, 0, 0]
        return p

    def talk(t, u):
        p = base()
        b = math.sin(t * 2) * 8
        p['upperarm_r'] = [14 + b, 0, AZ - 4]
        p['lowerarm_r'] = [42 + b, 0, 0]
        p['head'] = [math.sin(t) * 3, math.sin(t * 0.5) * 8, 0]
        return p

    def work(t, u):  # menata rak / merakit: tangan maju bergantian
        s = math.sin(t * 2)
        p = base()
        p['spine_02'] = [10, 0, 0]
        p['upperarm_l'] = [48 + s * 12, 0, -16]
        p['upperarm_r'] = [48 - s * 12, 0, 16]
        p['lowerarm_l'] = [55 - s * 10, 0, 0]
        p['lowerarm_r'] = [55 + s * 10, 0, 0]
        return p

    def sit(t, u):
        p = base()
        p.update({'thigh_l': [-85, 0, 0], 'thigh_r': [-85, 0, 0], 'calf_l': [85, 0, 0], 'calf_r': [85, 0, 0]})
        return p

    new_action('Idle', 48, idle)
    new_action('Walk', 32, walk)
    new_action('Carry', 32, carry)
    new_action('Talk', 48, talk)
    new_action('Work', 32, work)
    new_action('Sit', 8, sit)
    for name, act in acts.items():  # NLA track per action biar semua ikut diekspor
        tr = rig.animation_data.nla_tracks.new()
        tr.name = name
        tr.strips.new(name, 1, act)
        tr.mute = True
    return acts


def _srgb2lin(x):
    return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4


def stylize(rig):
    """gaya diorama: kulit/sepatu/kain jadi warna rata (rata-rata teksturnya), normal/spec map dibuang,
    bulu mata dibuang. Rambut, alis, dan mata tetap bertekstur kecil (butuh alpha)."""
    import numpy as np
    for o in rig.children_recursive:
        if o.type != 'MESH':
            continue
        nm = o.name.lower().split('.', 1)[-1]
        if nm.startswith('eyelash'):
            o['skip_export'] = True
            o.hide_render = True
            continue
        keep_tex = nm.startswith(('eyebrow', 'low-poly', 'lowpoly', 'eye')) or any(
            nm.startswith(h) for h in ('short', 'bob', 'ponytail', 'cortu_short', 'toigo_blunt', 'long', 'afro', 'braid'))
        for ms in o.material_slots:
            m = ms.material
            if not m or not m.use_nodes:
                continue
            nt = m.node_tree
            bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if not bsdf:
                continue
            # buang normal map / specular
            for n in list(nt.nodes):
                if n.type in ('NORMAL_MAP', 'BUMP'):
                    nt.nodes.remove(n)
            for inp in ('Normal', 'Specular IOR Level', 'Roughness', 'Metallic'):
                if inp in bsdf.inputs:
                    for l in list(bsdf.inputs[inp].links):
                        nt.links.remove(l)
            bsdf.inputs['Roughness'].default_value = 0.9
            bsdf.inputs['Metallic'].default_value = 0.0
            if keep_tex:
                continue
            bc = bsdf.inputs['Base Color']
            img = next((n.image for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image), None)
            if not bc.links or not img:
                continue
            px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
            px = px[px[:, 3] > 0.5] if (px[:, 3] > 0.5).any() else px
            avg = px[:, :3].mean(axis=0)
            col = [_srgb2lin(float(c)) for c in avg] if not img.is_float else [float(c) for c in avg]
            for l in list(bc.links):
                nt.links.remove(l)
            bc.default_value = (*col, 1)
    # gambar yang tak terpakai lagi dibersihkan biar nggak ikut ke GLB
    for img in list(bpy.data.images):
        if img.users == 0:
            bpy.data.images.remove(img)


def shrink_textures(maxsize=1024):
    for img in bpy.data.images:
        if img.size[0] > maxsize or img.size[1] > maxsize:
            r = maxsize / max(img.size)
            img.scale(max(1, int(img.size[0] * r)), max(1, int(img.size[1] * r)))


def build(spec):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    info = HumanService._create_default_human_info_dict()
    info['phenotype'].update(gender=spec['g'], age=spec['age'], weight=spec['w'], muscle=spec['m'], height=spec['h'],
                             proportions=0.6, race=dict(ASIA))
    info['rig'] = 'game_engine'
    info['skin_mhmat'] = frag('skins', spec['skin'], 'mhmat')
    info['skin_material_type'] = 'GAMEENGINE'
    info['eyes'] = frag('eyes', 'Low-poly')
    info['eyebrows'] = frag('eyebrows', spec.get('brows', 'Eyebrow001'))
    info['eyelashes'] = frag('eyelashes', 'Eyelashes02')
    info['hair'] = frag('hair', spec['hair'])
    info['proxy'] = frag('proxymeshes', 'Male1591' if spec['g'] > 0.5 else 'Female1605', 'proxy')
    info['clothes'] = [frag('clothes', c[0]) for c in spec['clothes']]
    st = HumanService.get_default_deserialization_settings()
    st['subdiv_levels'] = 0
    st['override_skin_model'] = 'GAMEENGINE'
    st['material_instances'] = 'NEVER'
    basemesh = HumanService.deserialize_from_dict(info, st)
    rig = basemesh.parent if basemesh.parent and basemesh.parent.type == 'ARMATURE' else next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    rig.name = spec['id']
    # material: baju seragam polos, rambut/alis alpha clip, sisanya opaque
    cloth_cols = {c[0].lower().replace(' ', '_'): c[1] for c in spec['clothes']}
    for o in rig.children_recursive:
        if o.type != 'MESH':
            continue
        nm = o.name.lower().split('.', 1)[-1]
        col = next((v for k, v in cloth_cols.items() if k[:14] == nm[:14]), None)
        if nm in ('eyebrow001',) or nm.startswith(('eyebrow', 'eyelash')):
            fix_materials(o, clip=True)
        elif any(nm.startswith(h) for h in ('short', 'bob', 'ponytail', 'cortu', 'toigo_blunt', 'long', 'afro', 'braid')) and o.name.lower().split('.', 1)[-1] not in cloth_cols:
            fix_materials(o, clip=True, tint=spec['hair_c'])
        elif col:
            fix_materials(o, recolor=col)
        else:
            fix_materials(o)
    if spec.get('peci'):
        add_head_item(rig, 'peci', '#111111')
    if spec.get('hijab'):
        add_head_item(rig, 'hijab', spec['hijab'])
    # basemesh disembunyikan kalau proxy ada (proxy yang diekspor)
    has_proxy = any(o.type == 'MESH' and 'proxy' in o.name.lower() or o.name.lower().endswith(('1591', '1605')) for o in bpy.data.objects)
    if has_proxy:
        basemesh['skip_export'] = True
    if os.environ.get('CHAR_DEBUG'):
        for o in bpy.data.objects:
            if o.type == 'MESH':
                print('DBG', o.name, 'parent=', o.parent.name if o.parent else None, [(ms.material.name, [n.type for n in ms.material.node_tree.nodes]) for ms in o.material_slots if ms.material])
    make_actions(rig)
    if STYLE == 'flat':
        stylize(rig)
        shrink_textures(256)
    else:
        shrink_textures(1024 if spec['id'].startswith('player') else 512)
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.data.objects:
        o.select_set(False)
    rig.select_set(True)
    for c in rig.children_recursive:
        if c.type == 'MESH' and not c.get('skip_export') and not c.hide_render:
            c.hide_set(False)
            c.select_set(True)
    path = os.path.join(OUT, spec['id'] + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                              export_animations=True, export_animation_mode='NLA_TRACKS', export_skins=True,
                              export_yup=True, export_image_format='AUTO')
    print('CHAR', spec['id'], os.path.getsize(path) // 1024, 'KB', [o.name for o in rig.children_recursive if o.type == 'MESH' and o.select_get()])


for spec in CHARS:
    if ONLY and spec['id'] not in ONLY:
        continue
    try:
        build(spec)
    except Exception as e:
        import traceback
        traceback.print_exc()
        print('CHARERR', spec['id'], e)

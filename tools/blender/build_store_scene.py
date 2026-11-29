"""Versi REAL: render latar AZAKA Express (isometrik, Cycles, cahaya hangat) seperti game warung isometrik.
Latar dirender sekali di Blender; di Godot dipakai sebagai gambar + geometri bayangan (proxy) untuk karakter 3D.

  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
     --python tools/blender/build_store_scene.py -- <out.png> [samples] [--chars]

Koordinat: Godot (x, y, z) = Blender (x, z, -y). Toko: x 0..10, Godot z -8..0 (Blender y 0..8).
"""
import bpy, bmesh, json, math, os, random, sys
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/store.png'
SAMPLES = int(argv[1]) if len(argv) > 1 and argv[1].isdigit() else 96
WITH_CHARS = '--chars' in argv
ICONS = argv[argv.index('--icons') + 1] if '--icons' in argv else ''
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TEX = os.path.join(ROOT, 'godot', 'assets', 'textures')
ATLAS = os.path.join(ROOT, 'assets', 'source', 'atlas', 'products')
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def G(x, y, z):
    """Godot -> Blender"""
    return Vector((x, -z, y))


def lin(h):
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


# ------------------------------------------------------------------ material
_mats = {}


def mat(name, col='#ffffff', rough=0.5, metal=0.0, spec=0.5):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    _mats[name] = m
    return m


def tex_mat(name, tex_id, scale=1.0, tint=None, rough_mul=1.0):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (scale, scale, scale)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    base = os.path.join(TEX, tex_id, tex_id + '_1K-JPG_')

    def img(suffix, non_color=False):
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(base + suffix)
        n.projection = 'BOX'
        n.projection_blend = 0.2
        if non_color:
            n.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
        return n
    c = img('Color.jpg')
    if tint:
        mx = nt.nodes.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        mx.blend_type = 'MULTIPLY'
        mx.inputs['Factor'].default_value = 1.0
        nt.links.new(c.outputs['Color'], mx.inputs['A'])
        mx.inputs['B'].default_value = lin(tint)
        nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    else:
        nt.links.new(c.outputs['Color'], b.inputs['Base Color'])
    r = img('Roughness.jpg', True)
    if rough_mul != 1.0:
        mm = nt.nodes.new('ShaderNodeMath')
        mm.operation = 'MULTIPLY'
        mm.inputs[1].default_value = rough_mul
        nt.links.new(r.outputs['Color'], mm.inputs[0])
        nt.links.new(mm.outputs[0], b.inputs['Roughness'])
    else:
        nt.links.new(r.outputs['Color'], b.inputs['Roughness'])
    n = img('NormalGL.jpg', True)
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = 0.6
    nt.links.new(n.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    _mats[name] = m
    return m


def tile_floor(name, c1, c2, scale=1.0 / 0.6, rough=0.22):
    """keramik mengilap: Brick Texture (nat tipis) + variasi warna per ubin"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    br = nt.nodes.new('ShaderNodeTexBrick')
    br.offset = 0.0
    br.inputs['Scale'].default_value = 1.0
    br.inputs['Mortar Size'].default_value = 0.004
    br.inputs['Mortar Smooth'].default_value = 0.3
    br.inputs['Brick Width'].default_value = 0.6
    br.inputs['Row Height'].default_value = 0.6
    br.inputs['Color1'].default_value = lin(c1)
    br.inputs['Color2'].default_value = lin(c2)
    br.inputs['Mortar'].default_value = lin('#9a958c')
    nt.links.new(tc.outputs['Object'], br.inputs['Vector'])
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 3.0
    nt.links.new(tc.outputs['Object'], noise.inputs['Vector'])
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'OVERLAY'
    mix.inputs['Factor'].default_value = 0.08
    nt.links.new(br.outputs['Color'], mix.inputs['A'])
    nt.links.new(noise.outputs['Color'], mix.inputs['B'])
    nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    rr = nt.nodes.new('ShaderNodeMapRange')
    rr.inputs['To Min'].default_value = rough
    rr.inputs['To Max'].default_value = rough + 0.25
    nt.links.new(noise.outputs['Fac'], rr.inputs['Value'])
    nt.links.new(rr.outputs['Result'], b.inputs['Roughness'])
    return m


# ------------------------------------------------------------------ geometri
def cube(name, size, pos, m, bevel=0.0, rot=0.0, parent=None):
    """size/pos dalam koordinat Godot (x, y=atas, z)."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = name
    o.scale = (size[0], size[2], size[1])
    o.location = G(*pos)
    o.rotation_euler = (0, 0, rot)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        bv = o.modifiers.new('bv', 'BEVEL')
        bv.width = bevel
        bv.segments = 2
        bv.limit_method = 'ANGLE'
        for p in o.data.polygons:
            p.use_smooth = True
        o.data.shade_smooth() if hasattr(o.data, 'shade_smooth') else None
    o.data.materials.append(m)
    if parent:
        o.parent = parent
    return o


def cyl(name, r, h, pos, m, verts=24, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h)
    o = bpy.context.object
    o.name = name
    o.location = G(pos[0], pos[1] + h / 2, pos[2])
    if bevel:
        bv = o.modifiers.new('bv', 'BEVEL')
        bv.width = bevel
        bv.segments = 2
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.materials.append(m)
    return o


def text(t, pos, size, m, rot_z=0.0, extrude=0.01, align='CENTER', rot_x=math.pi / 2):
    bpy.ops.object.text_add()
    o = bpy.context.object
    o.data.body = t
    o.data.size = size
    o.data.extrude = extrude
    o.data.align_x = align
    o.data.align_y = 'CENTER'
    o.location = G(*pos)
    o.rotation_euler = (rot_x, 0, rot_z)
    o.data.materials.append(m)
    return o


# ------------------------------------------------------------------ produk (UV dari atlas Godot)
meta = json.load(open(ATLAS + '.json'))
CELLS = meta['cells']
PRODUCTS = meta['products']
atlas_img = bpy.data.images.load(ATLAS + '.png')


def label_mat():
    if 'label' in _mats:
        return _mats['label']
    m = bpy.data.materials.new('label')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = atlas_img
    t.interpolation = 'Cubic'
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.38
    b.inputs['Coat Weight'].default_value = 0.15
    _mats['label'] = m
    return m


_proto = {}


def product_mesh(pid):
    if pid in _proto:
        return _proto[pid]
    d = PRODUCTS[pid]
    me = bpy.data.meshes.new('p_' + pid)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new()
    cap_m = mat('cap_' + pid, '#' + d.get('body', 'cccccc'), 0.35, 0.5 if d.get('shape') == 'cyl' else 0.0)
    me.materials.append(label_mat())
    me.materials.append(cap_m)
    if 'glb' in d:
        # perabot plastik: ember (kerucut terpotong) / kotak penyimpanan
        me.materials.clear()
        col = '#2f6fd6' if pid == 'ember' else '#e8ecef'
        me.materials.append(mat('plastic_' + pid, col, 0.32, 0.0))
        if pid == 'ember':
            bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=28, radius1=0.13, radius2=0.17, depth=0.28)
            bmesh.ops.translate(bm, vec=(0, 0, 0.14), verts=bm.verts)
        else:
            bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=(0.42, 0.32, 0.26), verts=bm.verts)
            bmesh.ops.translate(bm, vec=(0, 0, 0.13), verts=bm.verts)
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.use_smooth = pid == 'ember'
        _proto[pid] = me
        return me
    c = CELLS[pid]
    u0, v0, uw, vh = c
    # atlas Godot: v dari atas; Blender UV v dari bawah
    U = lambda f: u0 + uw * f
    V = lambda f: 1.0 - (v0 + vh * f)
    if d['shape'] == 'box':
        w, h, dp = d['w'], d['h'], d['d']
        hx, hy = w / 2, dp / 2
        P = lambda x, y, z: bm.verts.new((x, y, z))
        def face(vs, uvs, mi):
            f = bm.faces.new(vs)
            f.material_index = mi
            for l, (a, b2) in zip(f.loops, uvs):
                l[uv].uv = (a, b2)
        # depan (Blender -Y = Godot +Z depan)
        corners = {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (0, 1):
                    corners[(sx, sy, sz)] = P(sx * hx, sy * hy, sz * h)
        k = corners
        face([k[(-1, -1, 0)], k[(1, -1, 0)], k[(1, -1, 1)], k[(-1, -1, 1)]], [(U(0), V(1)), (U(1), V(1)), (U(1), V(0)), (U(0), V(0))], 0)
        face([k[(1, 1, 0)], k[(-1, 1, 0)], k[(-1, 1, 1)], k[(1, 1, 1)]], [(U(0), V(1)), (U(1), V(1)), (U(1), V(0)), (U(0), V(0))], 0)
        face([k[(1, -1, 0)], k[(1, 1, 0)], k[(1, 1, 1)], k[(1, -1, 1)]], [(U(.42), V(1)), (U(.58), V(1)), (U(.58), V(0)), (U(.42), V(0))], 0)
        face([k[(-1, 1, 0)], k[(-1, -1, 0)], k[(-1, -1, 1)], k[(-1, 1, 1)]], [(U(.42), V(1)), (U(.58), V(1)), (U(.58), V(0)), (U(.42), V(0))], 0)
        face([k[(-1, -1, 1)], k[(1, -1, 1)], k[(1, 1, 1)], k[(-1, 1, 1)]], [(0, 0)] * 4, 1)
        face([k[(-1, 1, 0)], k[(1, 1, 0)], k[(1, -1, 0)], k[(-1, -1, 0)]], [(0, 0)] * 4, 1)
    else:
        r, h = d['r'], d['h']
        seg = 24
        lo, hi = h * 0.08, h * 0.92
        rings = []
        for z in (0, lo, hi, h):
            rings.append([bm.verts.new((math.cos(2 * math.pi * i / seg) * r, math.sin(2 * math.pi * i / seg) * r, z)) for i in range(seg)])
        for i in range(seg):
            j = (i + 1) % seg
            t0 = i / seg * 2
            t1 = (i + 1) / seg * 2
            f0 = t0 if t0 <= 1 else 2 - t0
            f1 = t1 if t1 <= 1 else 2 - t1
            f = bm.faces.new([rings[1][i], rings[1][j], rings[2][j], rings[2][i]])
            f.material_index = 0
            f.smooth = True
            for l, (a, b2) in zip(f.loops, [(U(f0), V(1)), (U(f1), V(1)), (U(f1), V(0)), (U(f0), V(0))]):
                l[uv].uv = (a, b2)
            for (ra, rb) in ((0, 1), (2, 3)):
                f = bm.faces.new([rings[ra][i], rings[ra][j], rings[rb][j], rings[rb][i]])
                f.material_index = 1
                f.smooth = True
        bm.faces.new(rings[3]).material_index = 1
        bm.faces.new(list(reversed(rings[0]))).material_index = 1
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    _proto[pid] = me
    return me


def place(pid, pos, rot=0.0, parent=None):
    o = bpy.data.objects.new(pid, product_mesh(pid))
    bpy.context.collection.objects.link(o)
    o.location = G(*pos)
    o.rotation_euler = (0, 0, rot)
    return o


# ------------------------------------------------------------------ ikon produk untuk panel kasir
if ICONS:
    os.makedirs(ICONS, exist_ok=True)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 24
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = 256
    sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = lin('#d8d2c8')
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.7
    bpy.ops.object.light_add(type='AREA', location=(1.0, -1.2, 1.5))
    kl = bpy.context.object
    kl.data.energy = 60
    kl.data.size = 1.2
    kl.rotation_euler = (math.radians(45), 0, math.radians(40))
    cd = bpy.data.cameras.new('ic')
    cd.type = 'ORTHO'
    cam = bpy.data.objects.new('ic', cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    for pid in PRODUCTS:
        o = bpy.data.objects.new(pid, product_mesh(pid))
        sc.collection.objects.link(o)
        o.rotation_euler = (0, 0, math.radians(-25))
        d = PRODUCTS[pid]
        h = d.get('h', 0.3)
        wdt = max(d.get('w', d.get('r', 0.1) * 2), d.get('d', d.get('r', 0.1) * 2))
        cd.ortho_scale = max(h, wdt) * 1.45
        tgt = Vector((0, 0, h * 0.5))
        cam.location = tgt + Vector((0.35, -1.0, 0.45)).normalized() * 3
        cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(ICONS, pid + '.png')
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(o)
        print('ICON', pid)
    sys.exit(0)

# ------------------------------------------------------------------ toko
TEAL = '#0f766e'
floor = tile_floor('lantai', '#c9bfae', '#c1b6a3')
cube('lantai', (10.4, 0.06, 8.4), (5, -0.03, -4), floor)
mall_floor = tile_floor('lantai_mal', '#d9d0c0', '#d2c8b7', scale=1 / 0.8, rough=0.12)
cube('lantai_mal', (30, 0.05, 8), (5, -0.035, 4.0), mall_floor)
wall = tex_mat('dinding', 'Plaster001', 0.8, '#f2eee6')
cube('dinding_kiri', (0.2, 3.1, 8.4), (-0.1, 1.55, -4), wall)
cube('dinding_blk_a', (7.4, 3.1, 0.2), (3.6, 1.55, -8.1), wall)
cube('dinding_blk_b', (1.6, 3.1, 0.2), (9.3, 1.55, -8.1), wall)
cube('dinding_blk_c', (1.2, 0.95, 0.2), (7.9, 2.625, -8.1), wall)
teal_m = mat('teal', TEAL, 0.45)
cube('pita_kiri', (0.03, 0.35, 8.0), (0.015, 2.8, -4), teal_m)
cube('pita_blk', (10.0, 0.35, 0.03), (5, 2.8, -7.985), teal_m)
skirt = mat('plint', '#4b5563', 0.5)
cube('plint_kiri', (0.02, 0.1, 8.0), (0.01, 0.05, -4), skirt)
cube('plint_blk', (10.0, 0.1, 0.02), (5, 0.05, -7.99), skirt)
# dinding depan & kanan dipotong rendah (gaya diorama terbuka)
cube('sisa_kanan', (0.2, 0.25, 8.4), (10.1, 0.125, -4), wall)
frame = mat('kusen', '#2f343b', 0.35, 0.7)
for x in (0.0, 1.8, 3.6, 5.4, 7.2, 8.6, 10.0):
    cube('kusen_%s' % x, (0.06, 0.25, 0.08), (x, 0.125, 0), frame)
cube('ambang', (10.0, 0.04, 0.1), (5, 0.02, 0), frame)
# pintu gudang + plakat
cube('daun_pintu', (1.1, 2.1, 0.04), (7.9, 1.05, -8.05), mat('pintu', '#9ca3af', 0.4, 0.3), 0.01)
cube('plakat', (0.9, 0.22, 0.01), (7.9, 2.3, -7.99), mat('merah', '#b91c1c', 0.5))
text('GUDANG · KHUSUS KARYAWAN', (7.9, 2.3, -7.98), 0.07, mat('putih', '#ffffff', 0.5), 0, 0.002)
# jam dinding, poster, APAR
cl = cyl('jam', 0.17, 0.04, (0.02, 2.3, -2.2), mat('jam', '#f8fafc', 0.4))
cl.rotation_euler = (0, math.pi / 2, 0)
cl.location = G(0.04, 2.3, -2.2)
cube('poster', (0.01, 0.62, 0.9), (0.02, 1.9, -3.4), mat('merah2', '#dc2626', 0.6))
text('PROMO GAJIAN\nDISKON s.d. 30%', (0.03, 1.9, -3.4), 0.1, _mats['putih'], math.pi / 2, 0.002)
cyl('apar', 0.08, 0.55, (9.6, 0.0, -0.6), mat('apar', '#c1121f', 0.3, 0.2))


def bay(origin, ry, pids, title='', live='', rng=random):
    """modul rak 1 m, origin = tepi depan tengah (Godot), ry = hadap (0 = +z)"""
    fwd = Vector((math.sin(ry), 0, math.cos(ry)))
    right = Vector((math.cos(ry), 0, -math.sin(ry)))
    base = Vector(origin) - fwd * 0.22
    rz = ry  # Godot rot y -> Blender rot z (arah sama karena z dibalik & sumbu tegak)
    white = mat('rak_putih', '#f3f4f5', 0.3, 0.6)
    dark = mat('rak_gelap', '#363b42', 0.45, 0.5)
    peg = mat('pegboard', '#eef0f2', 0.45, 0.4)
    cube('plinth', (1.0, 0.12, 0.44), tuple(base + Vector((0, 0.06, 0))), dark, 0.01, rz)
    cube('back', (1.0, 1.75, 0.03), tuple(base - fwd * 0.21 + Vector((0, 0.95, 0))), peg, 0.004, rz)
    for s in (-0.5, 0.5):
        cube('tiang', (0.04, 1.8, 0.05), tuple(base - fwd * 0.2 + right * s + Vector((0, 0.9, 0))), white, 0.006, rz)
    for lv in (0.14, 0.54, 0.94, 1.34):
        cube('papan', (0.98, 0.025, 0.4), tuple(base + Vector((0, lv - 0.015, 0))), white, 0.005, rz)
        cube('strip', (0.98, 0.04, 0.008), tuple(base + fwd * 0.2 + Vector((0, lv - 0.01, 0))), mat('strip', '#fde68a', 0.5), 0, rz)
    if title:
        cube('header', (1.0, 0.26, 0.03), tuple(base - fwd * 0.2 + Vector((0, 1.98, 0))), teal_m, 0.006, rz)
        if not title.startswith('-'):
            text(title, tuple(base - fwd * 0.18 + Vector((0, 1.98, 0))), 0.11, _mats['putih'], rz, 0.003)
    for li, lv in enumerate((0.14, 0.54, 0.94, 1.34)):
        pid = pids[li % len(pids)]
        if pid == live and lv in (0.94, 1.34):
            continue
        d = PRODUCTS[pid]
        w = d.get('w', d.get('r', 0.05) * 2)
        dp = d.get('d', d.get('r', 0.05) * 2)
        ncol = max(1, int(0.94 / (w + 0.015)))
        nrow = 1 if 'glb' in d else max(1, int(0.36 / (dp + 0.01)))
        fill = rng.uniform(0.55, 1.0)
        for r in range(nrow):
            for k in range(ncol):
                if r == 0 and rng.random() > fill:
                    continue  # ada yang sudah dibeli: celah di barisan depan
                off = right * ((k - (ncol - 1) / 2) * (w + 0.015) + rng.uniform(-0.006, 0.006)) + fwd * (0.17 - dp / 2 - r * (dp + 0.01))
                p = base + off + Vector((0, lv + 0.012, 0))
                place(pid, tuple(p), rz + rng.uniform(-0.06, 0.06))


L = math.pi / 2
bay((0.45, 0, -4.2), L, ['sarung', 'obeng', 'obeng', 'sarung'], '-', 'obeng')
bay((0.45, 0, -5.2), L, ['lakban', 'sarung', 'sarung', 'lakban'], 'PERKAKAS', 'sarung')
bay((0.45, 0, -6.2), L, ['lakban', 'lakban', 'lakban', 'obeng'], '-', 'lakban')
bay((0.45, 0, -7.2), L, ['ember', 'kabel', 'kabel', 'kabel'], 'LISTRIK', 'kabel')
for z in (-4.0, -5.0, -6.0):
    bay((3.56, 0, z), -L, ['cat'] * 4 if z > -4.5 else (['lem'] * 4 if z > -5.5 else ['cat', 'lem', 'cat', 'lem']), 'CAT & LEM' if z == -5.0 else '-', 'cat' if z > -4.5 else ('lem' if z > -5.5 else ''))
    bay((4.44, 0, z), L, ['lampu', 'lampu', 'baterai', 'baterai'] if z > -4.5 else ['kabel', 'lampu', 'lampu', 'lampu'], 'LAMPU & BATERAI' if z == -5.0 else '-', 'baterai' if z > -4.5 else ('lampu' if z > -5.5 else ''))
    bay((6.36, 0, z), -L, ['pembersih'] * 4 if z > -5.5 else ['nyamuk', 'pembersih', 'nyamuk', 'pembersih'], 'KEBERSIHAN' if z == -5.0 else '-', 'pembersih' if z > -4.5 else '')
    bay((7.24, 0, z), L, ['nyamuk'] * 4 if z > -4.5 else ['lakban', 'nyamuk', 'nyamuk', 'pembersih'], 'RUMAH TANGGA' if z == -5.0 else '-', 'nyamuk' if z > -4.5 else '')
for x in (1.0, 2.0, 3.0, 4.0, 5.0, 6.0):
    bay((x, 0, -7.55), 0.0, ['ember', 'wadah', 'wadah', 'ember'] if int(x) % 2 == 0 else ['wadah', 'ember', 'ember', 'wadah'], 'PENYIMPANAN' if x in (3.0, 5.0) else '-', 'ember' if x == 3.0 else ('wadah' if x == 4.0 else ''))

# ------------------------------------------------------------------ kasir
C = Vector((2.75, 0, -1.85))
wood = tex_mat('kayu', 'WoodFloor051', 1.6, '#e8dccb')
cube('meja', (0.62, 0.92, 1.9), tuple(C + Vector((0, 0.46, 0))), wood, 0.01)
cube('top', (0.72, 0.04, 2.0), tuple(C + Vector((0, 0.94, 0))), mat('granit', '#202428', 0.18, 0.0), 0.008)
cube('panel', (0.01, 0.42, 1.86), tuple(C + Vector((0.315, 0.5, 0))), teal_m)
text('KASIR', tuple(C + Vector((0.322, 0.52, 0))), 0.16, _mats['putih'], L, 0.004)
mon_m = mat('hitam', '#121417', 0.3, 0.2)
M = C + Vector((-0.12, 0, -0.72))
cube('kaki_mon', (0.05, 0.28, 0.05), tuple(M + Vector((0, 1.08, 0))), mon_m, 0.005)
cube('monitor', (0.05, 0.27, 0.4), tuple(M + Vector((0, 1.3, 0))), mon_m, 0.008)
scr = bpy.data.materials.new('layar')
scr.use_nodes = True
em = scr.node_tree.nodes['Principled BSDF']
em.inputs['Base Color'].default_value = lin('#0b2a33')
em.inputs['Emission Color'].default_value = lin('#3fb7a8')
em.inputs['Emission Strength'].default_value = 1.2
cube('layar', (0.004, 0.23, 0.36), tuple(M + Vector((-0.028, 1.3, 0))), scr)
cube('laci', (0.42, 0.12, 0.42), tuple(C + Vector((-0.1, 0.89, 0.25))), mat('laci', '#2b2f36', 0.35, 0.5), 0.01)
cube('scanner', (0.08, 0.16, 0.08), tuple(C + Vector((-0.05, 1.04, 0.55))), mon_m, 0.01)
cube('printer', (0.18, 0.12, 0.16), tuple(C + Vector((-0.15, 1.02, -0.05))), mat('abu', '#d9dde2', 0.4), 0.012)
cube('qris', (0.02, 0.26, 0.18), tuple(C + Vector((0.22, 1.09, 0.75))), mat('putih_k', '#fafafa', 0.5), 0.004)
text('QRIS', tuple(C + Vector((0.232, 1.17, 0.75))), 0.05, _mats['merah'], L, 0.002)
# kresek & barang di meja
kresek = mat('kresek', '#141414', 0.55)
k = bpy.ops.mesh.primitive_uv_sphere_add(radius=0.16, location=G(*(C + Vector((0.05, 1.08, -0.35)))))
ko = bpy.context.object
ko.scale = (1, 0.8, 1.25)
ko.data.materials.append(kresek)
for p in ko.data.polygons:
    p.use_smooth = True
place('lampu', tuple(C + Vector((0.12, 0.96, 0.3))), 0.4)
place('lem', tuple(C + Vector((0.1, 0.96, 0.08))), 0.2)
# rak kecil di belakang kasir + kursi
cube('rak_belakang', (0.12, 1.7, 1.8), (0.06, 0.85, -1.9), mat('rak_putih', '#f3f4f5'), 0.01)
for lv in (0.58, 0.98, 1.38):
    cube('papan_rb', (0.3, 0.02, 1.8), (0.25, lv - 0.01, -1.9), mat('rak_putih', '#f3f4f5'), 0.004)
for lv in (0.6, 1.0, 1.4):
    for zz in range(8):
        pid = 'lampu' if lv > 1.3 else ('baterai' if lv > 0.9 else 'lakban')
        place(pid, (0.3, lv, -2.65 + zz * 0.21), L + random.uniform(-0.1, 0.1))
cyl('kursi_dudukan', 0.2, 0.05, (1.3, 0.6, -2.6), mat('kursi', '#1f2328', 0.5), 24, 0.01)
cyl('kursi_kaki', 0.025, 0.6, (1.3, 0.0, -2.6), mat('krom', '#c0c4c8', 0.2, 1.0))

# ------------------------------------------------------------------ fasad & mal
cube('logo_bg', (3.2, 0.55, 0.04), (3.5, 2.55, -7.97), teal_m, 0.01)
text('AZAKA', (3.05, 2.55, -7.94), 0.34, _mats['putih'], 0, 0.025)
text('express', (4.45, 2.48, -7.94), 0.15, mat('kuning', '#facc15', 0.4), 0, 0.015)
cube('keset', (1.4, 0.012, 0.9), (7.9, 0.006, -0.6), mat('keset', '#3b4048', 0.95))
for x in (7.1, 8.7):
    cube('sensor', (0.08, 1.5, 0.35), (x, 0.75, -0.35), mat('sensor', '#e5e7eb', 0.25, 0.4), 0.02)
for i in range(5):
    cube('keranjang%d' % i, (0.42, 0.2, 0.3), (9.4, 0.1 + i * 0.12, -0.55), mat('keranjang', '#d62828', 0.4), 0.02)
# kardus menumpuk dekat gudang (kerja belum selesai)
card = tex_mat('kardus', 'Plaster001', 2.0, '#c39258', 1.0)
for i, (x, z, y, r) in enumerate([(8.6, -7.3, 0.0, 0.1), (8.9, -7.0, 0.0, -0.2), (8.7, -7.15, 0.3, 0.3), (9.3, -7.4, 0.0, 0.05)]):
    cube('kardus%d' % i, (0.46, 0.3, 0.34), (x, y + 0.15, z), card, 0.01, r)
# tumpukan promo cat di palet depan rak + papan harga
pal = tex_mat('palet', 'WoodFloor051', 3.0, '#b08a5a')
cube('palet', (1.0, 0.12, 0.8), (5.4, 0.06, -2.55), pal, 0.005)
for ix in range(4):
    for iz in range(3):
        for iy in range(2 if (ix + iz) % 3 else 3):
            place('cat', (5.0 + ix * 0.25 + random.uniform(-0.01, 0.01), 0.12 + iy * 0.2, -2.8 + iz * 0.25), random.uniform(-0.3, 0.3))
cube('tiang_promo', (0.03, 1.2, 0.03), (5.95, 0.6, -2.2), mat('krom', '#c0c4c8', 0.2, 1.0))
cube('papan_promo', (0.5, 0.36, 0.02), (5.95, 1.32, -2.2), mat('merah2', '#dc2626', 0.6), 0.005)
text('CAT 5kg\nRp125.000', (5.95, 1.32, -2.188), 0.07, _mats['putih'], 0, 0.002)
# tempat sampah, ember pel, troli barang dekat gudang
cyl('sampah', 0.16, 0.45, (9.55, 0, -2.0), mat('sampah', '#2d6a4f', 0.5), 20, 0.01)
cyl('ember_pel', 0.17, 0.3, (9.2, 0, -7.55), mat('kuning_pel', '#f2b705', 0.45), 20, 0.01)
cube('gagang_pel', (0.03, 1.3, 0.03), (9.28, 0.95, -7.5), mat('krom', '#c0c4c8', 0.2, 1.0))
cube('troli_dasar', (0.5, 0.05, 0.7), (8.3, 0.08, -6.95), mat('besi_biru', '#2e5aa8', 0.4, 0.6), 0.01)
cube('troli_gagang', (0.5, 1.1, 0.04), (8.3, 0.6, -7.3), mat('besi_biru', '#2e5aa8', 0.4, 0.6), 0.01)
cube('kardus_troli', (0.46, 0.3, 0.34), (8.3, 0.26, -6.95), card, 0.01, 0.15)
cube('kardus_troli2', (0.46, 0.3, 0.34), (8.28, 0.56, -6.9), card, 0.01, -0.1)
# kipas berdiri di area kasir
cyl('kipas_dasar', 0.18, 0.03, (0.9, 0, -0.6), mon_m, 20)
cube('kipas_tiang', (0.03, 1.1, 0.03), (0.9, 0.55, -0.6), mon_m)
k2 = cyl('kipas_kepala', 0.22, 0.08, (0.9, 1.15, -0.6), mat('kipas', '#e8e8e8', 0.4), 24, 0.01)
k2.rotation_euler = (math.radians(70), 0, math.radians(-50))
# (stiker kuning dihapus: kelihatan seperti kotak nyasar di lantai)
# nota & kalkulator di meja kasir
cube('kalkulator', (0.1, 0.02, 0.15), tuple(C + Vector((-0.2, 0.97, 0.6))), mon_m, 0.004)
cube('nota', (0.12, 0.002, 0.18), tuple(C + Vector((-0.22, 0.962, 0.35))), mat('kertas', '#fbfaf5', 0.8), 0.0, 0.3)
# pot tanaman koridor
pot = mat('pot', '#57534e', 0.6)
leaf = mat('daun', '#3d7a35', 0.55)
for x in (-1.0, 11.0):
    cyl('pot', 0.3, 0.6, (x, 0, 1.4), pot, 24, 0.02)
    for j in range(9):
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.09, depth=0.9, location=G(x, 0.9, 1.4))
        lf = bpy.context.object
        lf.rotation_euler = (random.uniform(0.3, 0.8), 0, j * 0.7)
        lf.data.materials.append(leaf)

# ------------------------------------------------------------------ karakter (opsional)
if WITH_CHARS:
    CH = os.path.join(ROOT, 'godot', 'assets', 'characters')
    for cid, pos, ry in [('player_m', (1.75, 0, -1.85), L), ('extra1', (3.45, 0, -1.7), -L), ('hendra', (4.4, 0, -1.6), -L - 0.2), ('lina', (5.4, 0, -4.6), L), ('bayu', (1.4, 0, -5.4), -L), ('somad', (8.3, 0, -1.0), math.pi)]:
        bpy.ops.import_scene.gltf(filepath=os.path.join(CH, cid + '.glb'))
        roots = [o for o in bpy.context.selected_objects if o.parent is None]
        for o in roots:
            o.location = G(*pos)
            o.rotation_euler = (0, 0, ry)
            if o.type == 'ARMATURE':
                act = next((a for a in bpy.data.actions if a.name.startswith('Idle')), None)
                o.animation_data_create()
                if act:
                    o.animation_data.action = act

# ------------------------------------------------------------------ cahaya
w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = lin('#c9c2b6')
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.16
for x in (1.5, 3.9, 6.3, 8.7):
    for z in (-1.5, -3.9, -6.3):
        bpy.ops.object.light_add(type='AREA', location=G(x, 3.05, z))
        l = bpy.context.object
        l.data.shape = 'SQUARE'
        l.data.size = 0.6
        l.data.energy = 48
        l.data.color = (1.0, 0.86, 0.68)
        l.visible_camera = False
bpy.ops.object.light_add(type='AREA', location=G(5, 4.0, 3.5))
l = bpy.context.object
l.data.size = 8
l.data.energy = 120
l.data.color = (1.0, 0.9, 0.78)
l.rotation_euler = (math.radians(-25), 0, 0)
bpy.ops.object.light_add(type='SUN')
s = bpy.context.object
s.data.energy = 2.2
s.data.angle = math.radians(4)
s.data.color = (1.0, 0.82, 0.6)
s.rotation_euler = Euler((math.radians(48), 0, math.radians(-150)))
# plafon tak terlihat kamera tapi memantulkan cahaya
cube('plafon', (10.4, 0.05, 8.4), (5, 3.15, -4), mat('plafon', '#f4f2ee', 0.9)).visible_camera = False

# ------------------------------------------------------------------ kamera isometrik
cam_data = bpy.data.cameras.new('cam')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 13.5
cam = bpy.data.objects.new('cam', cam_data)
sc.collection.objects.link(cam)
target = G(4.9, 0.6, -4.0)
YAW = math.radians(38)   # dari depan-kanan
PITCH = math.radians(40)
d = 30
off = Vector((math.sin(YAW) * math.cos(PITCH), math.sin(PITCH), math.cos(YAW) * math.cos(PITCH))) * d
cam.location = target + G(off.x, off.y, off.z) - G(0, 0, 0)
direction = target - cam.location
cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
sc.camera = cam
json.dump({'yaw': YAW, 'pitch': PITCH, 'ortho': cam_data.ortho_scale, 'target': [4.9, 0.6, -4.0], 'res': [1920, 1080]},
          open(os.path.splitext(OUT)[0] + '.json', 'w'))

sc.render.engine = 'CYCLES'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for dv in prefs.devices:
        dv.use = True
    sc.cycles.device = 'GPU'
except Exception as e:
    print('GPU tidak tersedia:', e)
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.view_settings.view_transform = 'AgX'
try:
    sc.view_settings.look = 'AgX - Punchy'
except Exception:
    pass
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('RENDER OK', OUT)

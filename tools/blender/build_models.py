"""Bikin semua model 3D RapiRapi Home secara prosedural di Blender, lalu ekspor ke GLB.

Jalankan (macOS):
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python tools/blender/build_models.py -- assets/models assets/source

Hasil:
  assets/models/rapirapi.glb      -> dimuat game (satu node per model, nama = id produk)
  assets/source/rapirapi.blend    -> bisa dibuka & diedit manual di Blender

Konvensi: satuan meter, Z ke atas, bagian depan barang menghadap -Y
(setelah ekspor glTF, depan = +Z di Three.js). Origin tiap model di tengah bawah.
"""
import bpy
import math
import os
import sys
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT_DIR = args[0] if args else 'assets/models'
SRC_DIR = args[1] if len(args) > 1 else 'assets/source'
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(SRC_DIR, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
C = bpy.context


def lin(h):
    """hex sRGB -> warna linear untuk Principled BSDF."""
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(ch * 2 for ch in h)
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


MATS = {}


def M(name, hexc, rough=0.6, metal=0.0, emit=None, emit_str=1.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(hexc), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*lin(emit), 1)
        b.inputs['Emission Strength'].default_value = emit_str
    MATS[name] = m
    return m


# palet material bersama
WHITE = M('putih', '#f4f4f2', 0.45)
OFFW = M('putih_gading', '#ece6da', 0.5)
GREY = M('abu', '#9ca3af', 0.5)
DARK = M('hitam', '#1f2327', 0.45)
CHROME = M('krom', '#d7dbe0', 0.25, 1.0)
STEEL = M('baja', '#8d949c', 0.35, 0.9)
WOOD = M('kayu_jati', '#a8743f', 0.55)
WOODL = M('kayu_muda', '#d6b88a', 0.55)
WOODD = M('kayu_gelap', '#5a3a22', 0.5)
RUBBER = M('karet', '#121416', 0.8)
GLASS = M('layar', '#0d1520', 0.12, 0.0, '#13233a', 0.4)


def _finish(o, m, bevel=0.0, seg=2, smooth=False):
    o.data.materials.append(m)
    if bevel > 0:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width = bevel
        b.segments = seg
        b.limit_method = 'ANGLE'
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
        es = o.modifiers.new('split', 'EDGE_SPLIT')
        es.split_angle = math.radians(35)
    return o


def box(sx, sy, sz, loc, m, bevel=0.008, seg=2, rot=(0, 0, 0), smooth=False):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = C.object
    o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(o, m, bevel, seg, smooth)


def cyl(r, h, loc, m, rot=(0, 0, 0), verts=24, r2=None, bevel=0.0):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=h, location=loc, rotation=rot)
    return _finish(C.object, m, bevel, 2, True)


def sphere(r, loc, m, scale=(1, 1, 1), seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc)
    o = C.object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(o, m, 0, 2, True)


def torus(R, r, loc, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot, major_segments=36, minor_segments=10)
    return _finish(C.object, m, 0, 2, True)


def tube(p1, p2, r, m, verts=12):
    """silinder dari titik p1 ke p2 (rangka besi, kaki kursi)."""
    a, b = Vector(p1), Vector(p2)
    d = b - a
    o = cyl(r, d.length, (a + b) / 2, m, verts=verts)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return o


def extrude(points, h, z0, m, bevel=0.004):
    """poligon di bidang XY diekstrusi setinggi h."""
    me = bpy.data.meshes.new('ex')
    n = len(points)
    verts = [(x, y, z0) for x, y in points] + [(x, y, z0 + h) for x, y in points]
    faces = [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new('ex', me)
    C.collection.objects.link(o)
    C.view_layer.objects.active = o
    return _finish(o, m, bevel, 2)


MODELS = []


def model(name, x):
    """dekorator: jalankan builder, gabungkan semua part jadi satu mesh bernama `name`."""
    def deco(fn):
        before = set(bpy.data.objects)
        fn()
        parts = [o for o in bpy.data.objects if o not in before]
        dg = C.evaluated_depsgraph_get()
        for o in parts:  # terapkan modifier lewat mesh hasil evaluasi
            ev = o.evaluated_get(dg)
            me = bpy.data.meshes.new_from_object(ev)
            old = o.data
            o.modifiers.clear()
            o.data = me
            if old.users == 0:
                bpy.data.meshes.remove(old)
        bpy.ops.object.select_all(action='DESELECT')
        for o in parts:
            o.select_set(True)
        C.view_layer.objects.active = parts[0]
        if len(parts) > 1:
            bpy.ops.object.join()
        o = C.view_layer.objects.active
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        vs = [v.co for v in o.data.vertices]
        cx = (min(v.x for v in vs) + max(v.x for v in vs)) / 2
        cy = (min(v.y for v in vs) + max(v.y for v in vs)) / 2
        mz = min(v.z for v in vs)
        o.data.transform(Matrix.Translation((-cx, -cy, -mz)))
        o.location = (x, 0, 0)
        o.name = name
        o.data.name = name
        MODELS.append(o)
        return fn
    return deco


# ---------------------------------------------------------------- Level 1: rumah tangga kecil
@model('lampu', 0)
def _lampu():
    sphere(0.06, (0, 0, 0.125), M('kaca_susu', '#fbfaf5', 0.3, 0, '#fff4d6', 0.6), (1, 1, 1.08))
    cyl(0.038, 0.05, (0, 0, 0.07), WHITE, r2=0.03)
    cyl(0.026, 0.04, (0, 0, 0.025), CHROME)
    cyl(0.012, 0.008, (0, 0, 0.002), DARK)


@model('gantungan', 1)
def _gantungan():
    blue = M('plastik_biru', '#3b82f6', 0.4)
    for i in range(3):
        y = (i - 1) * 0.035
        tube((-0.2, y, 0.02), (0.2, y, 0.02), 0.006, blue)
        tube((-0.2, y, 0.02), (0, y, 0.16), 0.007, blue)
        tube((0.2, y, 0.02), (0, y, 0.16), 0.007, blue)
        tube((0, y, 0.16), (0, y, 0.2), 0.005, CHROME)
        torus(0.025, 0.004, (0.0, y, 0.22), CHROME, rot=(math.pi / 2, 0, 0))


@model('wadah', 2)
def _wadah():
    clear = M('plastik_bening', '#cfe3ef', 0.15)
    lid = M('tutup_hijau', '#22a06b', 0.4)
    box(0.46, 0.33, 0.26, (0, 0, 0.13), clear, 0.02, 3)
    box(0.48, 0.35, 0.035, (0, 0, 0.275), lid, 0.012, 3)
    for sx in (-1, 1):
        box(0.02, 0.1, 0.06, (sx * 0.245, 0, 0.255), lid, 0.005)


# ---------------------------------------------------------------- Level 2: furnitur flat-pack kecil
@model('raksusun', 3)
def _raksusun():
    tray = M('plastik_putih', '#f2f2ef', 0.45)
    for i in range(4):
        box(0.5, 0.36, 0.025, (0, 0, 0.03 + i * 0.3), tray, 0.006)
        box(0.5, 0.01, 0.04, (0, -0.175, 0.055 + i * 0.3), tray, 0.003)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(0.014, 0.98, (sx * 0.235, sy * 0.165, 0.49), GREY, verts=12)


@model('kursilipat', 4)
def _kursilipat():
    seat = M('jok_hitam', '#22262b', 0.5)
    box(0.42, 0.4, 0.04, (0, 0, 0.46), seat, 0.012, 3)
    box(0.4, 0.035, 0.24, (0, 0.2, 0.8), seat, 0.01, 3)
    for sx in (-0.2, 0.2):
        tube((sx, -0.2, 0.0), (sx, 0.22, 0.95), 0.012, CHROME)
        tube((sx, 0.18, 0.0), (sx, -0.16, 0.45), 0.012, CHROME)
    tube((-0.2, -0.2, 0.02), (0.2, -0.2, 0.02), 0.01, CHROME)
    tube((-0.2, 0.18, 0.02), (0.2, 0.18, 0.02), 0.01, CHROME)


@model('mejalipat', 5)
def _mejalipat():
    top = M('hpl_putih', '#eeebe4', 0.45)
    box(0.6, 0.4, 0.025, (0, 0, 0.29), top, 0.008)
    box(0.6, 0.02, 0.02, (0, -0.19, 0.305), WOODL, 0.004)
    for sx in (-0.26, 0.26):
        tube((sx, -0.15, 0.0), (sx, -0.15, 0.28), 0.01, DARK)
        tube((sx, 0.15, 0.0), (sx, 0.15, 0.28), 0.01, DARK)
        tube((sx, -0.15, 0.01), (sx, 0.15, 0.01), 0.01, DARK)


# ---------------------------------------------------------------- Level 3: elektronik kecil
@model('kipas', 6)
def _kipas():
    body = M('kipas_putih', '#f1f2f0', 0.4)
    blade = M('baling_biru', '#7cc4f2', 0.3)
    cyl(0.2, 0.04, (0, 0, 0.02), body, verts=32)
    cyl(0.022, 0.9, (0, 0, 0.48), CHROME)
    sphere(0.085, (0, 0.06, 1.0), body, (1, 1.4, 1))
    for i in range(3):
        a = i * 2 * math.pi / 3
        box(0.075, 0.012, 0.15, (math.cos(a) * 0.09, -0.07, 1.0 + math.sin(a) * 0.09), blade, 0.01, rot=(0, -a + math.pi / 2, 0))
    torus(0.2, 0.006, (0, -0.07, 1.0), CHROME, rot=(math.pi / 2, 0, 0))
    torus(0.2, 0.006, (0, -0.03, 1.0), CHROME, rot=(math.pi / 2, 0, 0))
    for i in range(8):
        a = i * math.pi / 4
        tube((math.cos(a) * 0.2, -0.07, 1.0 + math.sin(a) * 0.2), (math.cos(a) * 0.2, -0.03, 1.0 + math.sin(a) * 0.2), 0.004, CHROME, 6)
    sphere(0.03, (0, -0.08, 1.0), body)
    box(0.12, 0.05, 0.03, (0, -0.12, 0.05), body, 0.008)


@model('ricecooker', 7)
def _ricecooker():
    body = M('rc_putih', '#f6f5f1', 0.35)
    accent = M('rc_merah', '#d64545', 0.4)
    cyl(0.16, 0.2, (0, 0, 0.11), body, verts=36, bevel=0.02)
    sphere(0.165, (0, 0, 0.21), body, (1, 1, 0.42), 32)
    cyl(0.17, 0.02, (0, 0, 0.2), GREY, verts=36)
    box(0.08, 0.03, 0.06, (0, -0.16, 0.12), accent, 0.008)
    box(0.13, 0.03, 0.025, (0, 0, 0.3), GREY, 0.01)
    cyl(0.12, 0.015, (0, 0, 0.0075), DARK, verts=24)


@model('setrika', 8)
def _setrika():
    plate = M('alas_setrika', '#c9ced4', 0.25, 0.9)
    body = M('setrika_ungu', '#7c5cc4', 0.35)
    pts = [(-0.06, 0.12), (0.06, 0.12), (0.065, -0.02), (0.0, -0.13), (-0.065, -0.02)]
    extrude(pts, 0.018, 0.0, plate)
    extrude([(x * 0.92, y * 0.92) for x, y in pts], 0.05, 0.018, body)
    box(0.04, 0.17, 0.035, (0, 0.03, 0.115), body, 0.015, 3, smooth=True)
    box(0.03, 0.03, 0.05, (0, 0.11, 0.085), body, 0.01)
    box(0.03, 0.03, 0.05, (0, -0.04, 0.085), body, 0.01)
    cyl(0.012, 0.012, (0, -0.06, 0.075), M('dial', '#f5c542', 0.4), rot=(0, 0, 0))


# ---------------------------------------------------------------- Level 4: furnitur besar
@model('lemari', 9)
def _lemari():
    body = M('lemari_putih', '#efeae0', 0.5)
    box(0.9, 0.52, 1.78, (0, 0, 0.94), body, 0.008)
    box(0.92, 0.54, 0.03, (0, 0, 1.845), WOOD, 0.006)
    box(0.9, 0.5, 0.06, (0, 0, 0.03), WOODD, 0.004)
    for sx in (-1, 1):
        box(0.442, 0.022, 1.66, (sx * 0.224, -0.27, 0.93), WOODL, 0.006)
        box(0.012, 0.025, 0.22, (-sx * 0.03, -0.29, 1.0), CHROME, 0.004)
    box(0.004, 0.004, 1.6, (0, -0.282, 0.93), DARK, 0)


@model('mejakerja', 10)
def _mejakerja():
    top = M('meja_oak', '#c49a6c', 0.5)
    frame = M('rangka_hitam', '#2a2d31', 0.45, 0.4)
    box(1.2, 0.6, 0.03, (0, 0, 0.745), top, 0.006)
    for sx in (-0.56, 0.0):
        box(0.04, 0.55, 0.04, (sx, 0, 0.02), frame, 0.004)
        box(0.04, 0.04, 0.71, (sx, 0, 0.375), frame, 0.004)
    box(0.04, 0.55, 0.04, (-0.56, 0, 0.71), frame, 0.004)
    box(0.42, 0.55, 0.7, (0.37, 0, 0.38), top, 0.006)
    for i in range(3):
        box(0.4, 0.02, 0.2, (0.37, -0.28, 0.17 + i * 0.22), WOODL, 0.006)
        box(0.12, 0.02, 0.015, (0.37, -0.295, 0.22 + i * 0.22), CHROME, 0.004)


@model('sofa', 11)
def _sofa():
    fab = M('sofa_kain', '#5b7fa6', 0.85)
    cush = M('sofa_bantal', '#6a8db3', 0.85)
    box(1.5, 0.82, 0.22, (0, 0, 0.27), fab, 0.06, 4, smooth=True)
    box(1.5, 0.2, 0.5, (0, 0.31, 0.6), fab, 0.08, 4, smooth=True)
    for sx in (-1, 1):
        box(0.18, 0.82, 0.38, (sx * 0.75, 0, 0.45), fab, 0.08, 4, smooth=True)
        box(0.64, 0.62, 0.14, (sx * 0.33, -0.08, 0.44), cush, 0.06, 4, smooth=True)
        box(0.62, 0.16, 0.42, (sx * 0.33, 0.19, 0.68), cush, 0.07, 4, smooth=True)
    for sx in (-0.7, 0.7):
        for sy in (-0.33, 0.33):
            cyl(0.025, 0.16, (sx, sy, 0.08), WOODD, r2=0.018, verts=12)


# ---------------------------------------------------------------- Level 5: elektronik besar
@model('tv', 12)
def _tv():
    box(0.98, 0.045, 0.58, (0, 0, 0.42), DARK, 0.006)
    box(0.955, 0.01, 0.555, (0, -0.024, 0.42), GLASS, 0.002)
    box(0.07, 0.012, 0.012, (0, -0.025, 0.137), CHROME, 0.002)
    for sx in (-0.38, 0.38):
        tube((sx, 0.0, 0.13), (sx - 0.05 * (1 if sx > 0 else -1), -0.12, 0.0), 0.01, DARK)
        tube((sx, 0.0, 0.13), (sx - 0.05 * (1 if sx > 0 else -1), 0.12, 0.0), 0.01, DARK)


@model('kulkas', 13)
def _kulkas():
    body = M('kulkas_silver', '#c9cdd1', 0.3, 0.6)
    box(0.62, 0.62, 1.6, (0, 0, 0.82), body, 0.02, 3)
    box(0.6, 0.03, 0.42, (0, -0.32, 1.37), body, 0.015, 3)
    box(0.6, 0.03, 1.08, (0, -0.32, 0.6), body, 0.015, 3)
    for z, h in ((1.37, 0.28), (0.85, 0.5)):
        box(0.02, 0.03, h, (0.25, -0.345, z), DARK, 0.006)
    box(0.12, 0.005, 0.05, (-0.15, -0.338, 1.5), M('panel_biru', '#1d4e89', 0.3, 0, '#3b82f6', 0.5), 0)
    box(0.6, 0.6, 0.04, (0, 0, 0.02), DARK, 0.004)


@model('ac', 14)
def _ac():
    body = M('ac_putih', '#f7f7f5', 0.35)
    box(0.82, 0.21, 0.28, (0, 0, 0.16), body, 0.04, 4, smooth=True)
    box(0.7, 0.02, 0.03, (0, -0.1, 0.05), DARK, 0.008)
    for i in range(5):
        box(0.78, 0.004, 0.004, (0, -0.106, 0.14 + i * 0.03), M('ac_garis', '#e3e4e2', 0.4), 0)
    box(0.06, 0.004, 0.025, (0.3, -0.107, 0.24), M('ac_led', '#0ea5e9', 0.3, 0, '#38bdf8', 2.0), 0)


# ---------------------------------------------------------------- properti dunia
@model('truk', 17)
def _truk():
    paint = M('truk_cat', '#1f7a4d', 0.45, 0.2)
    boxc = M('truk_boks', '#eef0ee', 0.5)
    glass = M('kaca_truk', '#1d2733', 0.1, 0.2)
    box(1.75, 4.4, 0.25, (0, 0, 0.55), DARK, 0.02)
    box(1.75, 1.2, 1.35, (0, -1.55, 1.25), paint, 0.06, 3)
    box(1.6, 0.05, 0.6, (0, -2.16, 1.55), glass, 0.01)
    for sx in (-1, 1):
        box(0.05, 0.7, 0.5, (sx * 0.876, -1.6, 1.55), glass, 0.01)
        box(0.25, 0.06, 0.12, (sx * 0.65, -2.17, 0.85), M('lampu_truk', '#fff2b3', 0.2, 0, '#ffe9a0', 1.5), 0.01)
    box(1.8, 0.12, 0.25, (0, -2.18, 0.62), DARK, 0.02)
    box(1.8, 2.9, 1.8, (0, 0.65, 1.62), boxc, 0.03, 2)
    box(1.82, 0.04, 0.32, (0, -0.8, 2.3), paint, 0.005)
    for sx in (-1, 1):
        for sy in (-1.55, 1.25):
            cyl(0.38, 0.28, (sx * 0.78, sy, 0.38), RUBBER, rot=(0, math.pi / 2, 0), verts=28)
            cyl(0.2, 0.3, (sx * 0.78, sy, 0.38), CHROME, rot=(0, math.pi / 2, 0), verts=20)


@model('palet', 20)
def _palet():
    for i in range(3):
        box(1.2, 0.1, 0.1, (0, (i - 1) * 0.5, 0.05), WOODL, 0.004)
    for i in range(7):
        box(0.12, 1.1, 0.025, ((i - 3) * 0.18, 0, 0.115), WOODL, 0.003)
    carton = M('karton', '#c69a62', 0.8)
    tape = M('lakban', '#b98a52', 0.5)
    for i in range(4):
        x, y = (i % 2 - 0.5) * 0.58, (i // 2 - 0.5) * 0.52
        box(0.55, 0.5, 0.42, (x, y, 0.34), carton, 0.01)
        box(0.56, 0.08, 0.425, (x, y, 0.34), tape, 0.002)
    box(0.55, 0.5, 0.42, (-0.29, -0.26, 0.76), carton, 0.01)


@model('rakgudang', 23)
def _rakgudang():
    upright = M('rak_biru', '#1e4fa3', 0.45, 0.3)
    beam = M('rak_oranye', '#e8731c', 0.45, 0.3)
    carton = M('karton', '#c69a62', 0.8)
    for sx in (-1.35, 1.35):
        for sy in (-0.45, 0.45):
            box(0.08, 0.08, 2.6, (sx, sy, 1.3), upright, 0.004)
        for z in (0.3, 1.1, 1.9):
            box(0.06, 0.9, 0.04, (sx, 0, z), upright, 0.002)
    for z in (0.15, 1.0, 1.85):
        for sy in (-0.45, 0.45):
            box(2.7, 0.06, 0.1, (0, sy, z), beam, 0.004)
        box(2.6, 0.9, 0.02, (0, 0, z + 0.06), WOODL, 0.002)
    for z in (0.15, 1.0, 1.85):
        for i in range(3):
            box(0.7, 0.75, 0.55, ((i - 1) * 0.85, 0, z + 0.35), carton, 0.01)


# ---------------------------------------------------------------- M1: toko perkakas AZAKA
TEAL = M('azaka_toska', '#0f766e', 0.45)
YEL = M('azaka_kuning', '#facc15', 0.4)
SHELF = M('rak_putih', '#e9ecef', 0.4, 0.3)


@model('gondola', 30)
def _gondola():
    """1 bay rak gondola dua sisi: 1,2 m x 0,9 m x 1,8 m. Sisi depan = -Y, belakang = +Y."""
    box(1.2, 0.9, 0.1, (0, 0, 0.05), M('alas_rak', '#3f4650', 0.6), 0.005)
    box(1.2, 0.04, 1.7, (0, 0, 0.95), SHELF, 0.004)
    for z in (0.12, 0.52, 0.92, 1.32):
        for sy in (-1, 1):
            box(1.18, 0.4, 0.025, (0, sy * 0.22, z), SHELF, 0.003)
            box(1.18, 0.012, 0.045, (0, sy * 0.425, z + 0.005), YEL, 0.002)
    for sx in (-1, 1):
        box(0.04, 0.12, 1.75, (sx * 0.58, 0, 0.92), M('tiang_rak', '#adb5bd', 0.35, 0.6), 0.003)
    box(1.2, 0.06, 0.18, (0, 0, 1.88), TEAL, 0.006)


@model('endcap', 31)
def _endcap():
    box(0.9, 0.5, 0.1, (0, 0, 0.05), M('alas_rak', '#3f4650', 0.6), 0.005)
    box(0.9, 0.04, 1.5, (0, 0.23, 0.8), SHELF, 0.004)
    for z in (0.12, 0.55, 0.98):
        box(0.88, 0.45, 0.025, (0, 0, z), SHELF, 0.003)
        box(0.88, 0.012, 0.05, (0, -0.225, z + 0.005), YEL, 0.002)
    box(0.95, 0.06, 0.5, (0, 0.23, 1.75), M('promo_merah', '#dc2626', 0.4), 0.01)


@model('kasir', 32)
def _kasir():
    wood = M('kasir_panel', '#e7e2d6', 0.5)
    box(1.8, 0.7, 0.9, (0, 0, 0.45), wood, 0.01)
    box(1.82, 0.72, 0.04, (0, 0, 0.92), M('kasir_top', '#2b3036', 0.35), 0.006)
    box(1.1, 0.45, 0.02, (-0.3, -0.05, 0.95), RUBBER, 0.004)
    box(1.8, 0.03, 0.2, (0, -0.36, 0.75), TEAL, 0.004)
    box(0.04, 0.04, 0.35, (0.65, 0.2, 1.12), DARK, 0.004)
    box(0.38, 0.03, 0.26, (0.65, 0.2, 1.36), DARK, 0.006)
    box(0.34, 0.01, 0.22, (0.65, 0.18, 1.36), GLASS, 0.002)
    box(0.12, 0.2, 0.05, (0.45, -0.1, 0.97), DARK, 0.006)
    box(0.09, 0.14, 0.04, (0.8, -0.15, 0.96), M('edc', '#374151', 0.4), 0.008)
    box(0.12, 0.12, 0.15, (0.45, -0.25, 1.02), M('scanner', '#1f2937', 0.4), 0.01)


@model('keranjang', 33)
def _keranjang():
    red = M('keranjang_merah', '#d62828', 0.45)
    box(0.42, 0.3, 0.02, (0, 0, 0.01), red, 0.003)
    for sx in (-1, 1):
        box(0.02, 0.3, 0.22, (sx * 0.21, 0, 0.12), red, 0.003)
    for sy in (-1, 1):
        box(0.42, 0.02, 0.22, (0, sy * 0.15, 0.12), red, 0.003)
    torus(0.15, 0.012, (0, 0, 0.23), M('gagang_hitam', '#111', 0.5), rot=(0, math.pi / 2, 0))


@model('troli', 34)
def _troli():
    wire = M('troli_krom', '#c3c8ce', 0.3, 0.8)
    box(0.55, 0.85, 0.45, (0, 0, 0.72), M('troli_jaring', '#b7bec6', 0.35, 0.7), 0.01)
    box(0.5, 0.8, 0.02, (0, 0, 0.52), DARK, 0.003)
    tube((-0.26, 0.42, 0.95), (0.26, 0.42, 0.95), 0.018, TEAL)
    for sx in (-0.22, 0.22):
        tube((sx, 0.42, 0.95), (sx, 0.35, 0.1), 0.014, wire)
        tube((sx, -0.38, 0.5), (sx, -0.38, 0.1), 0.014, wire)
        tube((sx, -0.38, 0.1), (sx, 0.35, 0.1), 0.012, wire)
        for sy in (-0.38, 0.35):
            cyl(0.05, 0.04, (sx, sy, 0.05), RUBBER, rot=(0, math.pi / 2, 0), verts=14)


@model('gate', 35)
def _gate():
    for sx in (-0.6, 0.6):
        box(0.08, 0.35, 1.5, (sx, 0, 0.75), M('gate_abu', '#d1d5db', 0.3, 0.4), 0.02)
        box(0.09, 0.3, 0.12, (sx, 0, 1.45), TEAL, 0.01)


@model('mobil', 36)
def _mobil():
    paint = M('mobil_cat', '#b91c1c', 0.25, 0.4)
    glass = M('kaca_mobil', '#1b2533', 0.08, 0.3)
    box(1.65, 3.7, 0.6, (0, 0, 0.55), paint, 0.12, 4, smooth=True)
    box(1.45, 2.0, 0.5, (0, 0.25, 1.05), paint, 0.15, 4, smooth=True)
    box(1.47, 1.7, 0.36, (0, 0.25, 1.08), glass, 0.08)
    for sx in (-0.72, 0.72):
        for sy in (-1.2, 1.2):
            cyl(0.31, 0.22, (sx, sy, 0.31), RUBBER, rot=(0, math.pi / 2, 0), verts=24)
            cyl(0.18, 0.23, (sx, sy, 0.31), CHROME, rot=(0, math.pi / 2, 0), verts=16)
    for sx in (-0.55, 0.55):
        box(0.3, 0.04, 0.1, (sx, -1.86, 0.65), M('lampu_mobil', '#fff7d6', 0.2, 0, '#fff1c0', 1.0), 0.01)


@model('palu', 40)
def _palu():
    cyl(0.016, 0.3, (0, 0, 0.15), M('gagang_palu', '#c27b2f', 0.5), verts=12)
    box(0.12, 0.035, 0.035, (0.015, 0, 0.31), STEEL, 0.006)
    box(0.04, 0.03, 0.03, (-0.06, 0, 0.315), STEEL, 0.004)
    cyl(0.02, 0.1, (0, 0, 0.05), RUBBER, verts=12)


@model('obeng', 41)
def _obeng():
    box(0.18, 0.02, 0.26, (0, 0, 0.13), M('kartu_blister', '#f5f5f4', 0.5), 0.004)
    box(0.18, 0.005, 0.06, (0, -0.012, 0.23), TEAL, 0.001)
    for i, c in enumerate(('#e11d48', '#facc15', '#2563eb')):
        x = (i - 1) * 0.05
        cyl(0.012, 0.08, (x, -0.022, 0.15), M('gagang_' + c, c, 0.4), verts=10)
        cyl(0.004, 0.08, (x, -0.022, 0.07), STEEL, verts=8)


@model('bor', 42)
def _bor():
    body = M('bor_kuning', '#f2b705', 0.4)
    box(0.22, 0.065, 0.075, (0.02, 0, 0.2), body, 0.02, 3)
    box(0.05, 0.06, 0.14, (-0.03, 0, 0.11), body, 0.015, 3)
    box(0.1, 0.075, 0.05, (-0.03, 0, 0.025), RUBBER, 0.01)
    cyl(0.022, 0.06, (0.16, 0, 0.2), DARK, rot=(0, math.pi / 2, 0), verts=14)
    cyl(0.004, 0.06, (0.22, 0, 0.2), STEEL, rot=(0, math.pi / 2, 0), verts=8)


@model('cat', 43)
def _cat():
    cyl(0.09, 0.2, (0, 0, 0.1), M('kaleng', '#d4d7dc', 0.3, 0.8), verts=28)
    cyl(0.091, 0.1, (0, 0, 0.1), M('label_cat', '#0ea5e9', 0.4), verts=28)
    cyl(0.088, 0.012, (0, 0, 0.205), M('tutup_cat', '#b8bdc4', 0.3, 0.8), verts=28)
    torus(0.07, 0.004, (0, 0, 0.21), STEEL, rot=(math.pi / 2, 0, 0))


@model('lem', 44)
def _lem():
    cyl(0.035, 0.12, (0, 0, 0.06), M('botol_lem', '#f8f8f6', 0.35), verts=18)
    cyl(0.036, 0.05, (0, 0, 0.065), M('label_lem', '#16a34a', 0.4), verts=18)
    cyl(0.022, 0.03, (0, 0, 0.135), M('tutup_lem', '#f97316', 0.4), verts=14, r2=0.01)


@model('kuas', 45)
def _kuas():
    box(0.03, 0.012, 0.14, (0, 0, 0.07), M('gagang_kuas', '#b5651d', 0.5), 0.004)
    box(0.07, 0.016, 0.03, (0, 0, 0.155), STEEL, 0.003)
    box(0.068, 0.014, 0.07, (0, 0, 0.205), M('bulu_kuas', '#3b2a1a', 0.8), 0.002)


@model('kabel', 46)
def _kabel():
    w = M('terminal_putih', '#f4f4f2', 0.4)
    box(0.26, 0.06, 0.04, (0, 0, 0.02), w, 0.01, 3)
    for i in range(4):
        cyl(0.016, 0.004, (-0.09 + i * 0.06, 0, 0.042), DARK, verts=12)
    box(0.02, 0.015, 0.015, (0.11, -0.02, 0.045), M('saklar', '#ef4444', 0.4), 0.002)
    torus(0.06, 0.006, (-0.06, 0.08, 0.008), DARK, rot=(0, 0, 0))


@model('baterai', 47)
def _baterai():
    box(0.12, 0.015, 0.16, (0, 0, 0.08), M('kartu_baterai', '#111827', 0.5), 0.003)
    for i in range(4):
        cyl(0.0105, 0.05, (-0.036 + i * 0.024, -0.016, 0.08), M('sel_baterai', '#f59e0b', 0.3, 0.5), verts=12)


@model('ember', 48)
def _ember():
    blue = M('ember_biru', '#2563eb', 0.45)
    cyl(0.15, 0.24, (0, 0, 0.12), blue, r2=0.12, verts=28)
    cyl(0.112, 0.01, (0, 0, 0.005), blue, verts=28)
    torus(0.15, 0.006, (0, 0, 0.24), blue, rot=(math.pi / 2, 0, 0))


@model('sapu', 49)
def _sapu():
    cyl(0.012, 0.75, (0.1, 0, 0.03), M('gagang_sapu', '#22c55e', 0.4), rot=(0, math.pi / 2, 0), verts=10)
    box(0.04, 0.22, 0.05, (-0.29, 0, 0.03), M('kepala_sapu', '#16a34a', 0.4), 0.006)
    box(0.07, 0.2, 0.03, (-0.34, 0, 0.02), M('ijuk', '#7c5a2c', 0.9), 0.002)


# susun berderet biar enak dilihat di file .blend
for i, o in enumerate(MODELS):
    o.location = ((i % 6) * 2.2, (i // 6) * 3.0, 0)

out = os.path.join(OUT_DIR, 'rapirapi.glb')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(SRC_DIR, 'rapirapi.blend')))
print('MODELS', len(MODELS), [o.name for o in MODELS])
print('EXPORTED', out)

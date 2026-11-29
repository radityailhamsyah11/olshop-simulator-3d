class_name Store
extends World
## AZAKA Express versi first-person: satu ruangan toko kecil di koridor mal Plaza Kawan Baru.
## x ke kanan, z ke arah koridor (pintu di z = 0). Interior x 0..10, z -8..0, gudang di balik dinding belakang.

const H := 3.1            # tinggi plafon
const LEVELS := [0.14, 0.54, 0.94, 1.34]
const LIVE_LEVELS := [0.94, 1.34]   # tingkat yang dipakai pembeli & diisi pemain
const BAY_W := 1.0

## kemasan produk (merek fiktif). ukuran dalam meter. harga dalam ribuan rupiah.
const PRODUCTS := {
	"cat": {"n": "Cat tembok 5kg", "b": "WARNAKITA", "s": "Cat Tembok\nPutih Susu · 5 kg", "p": 135, "shape": "cyl", "r": 0.105, "h": 0.2, "body": "e9eef2", "lab": "1d4ed8", "acc": "fbbf24"},
	"lem": {"n": "Lem kayu 300g", "b": "LEMKUAT", "s": "Lem Kayu Putih\n300 gram", "p": 18, "shape": "cyl", "r": 0.045, "h": 0.1, "body": "ffffff", "lab": "f59e0b", "acc": "7c2d12"},
	"nyamuk": {"n": "Semprot serangga 600ml", "b": "NYAMUK-OFF", "s": "Aerosol 600 ml\nwangi jeruk", "p": 42, "shape": "cyl", "r": 0.034, "h": 0.21, "body": "d1d5db", "lab": "047857", "acc": "fde047"},
	"lakban": {"n": "Lakban cokelat 48mm", "b": "REKAT", "s": "Lakban OPP\n48mm × 90 yard", "p": 16, "shape": "cyl", "r": 0.056, "h": 0.048, "body": "b07a3c", "lab": "92400e", "acc": "fef3c7"},
	"baterai": {"n": "Baterai AA isi 4", "b": "VOLTOK", "s": "Alkaline AA\nisi 4", "p": 25, "shape": "box", "w": 0.09, "h": 0.13, "d": 0.025, "body": "111827", "lab": "111827", "acc": "facc15"},
	"lampu": {"n": "Lampu LED 12W", "b": "TERANGIN", "s": "LED 12 Watt\nputih 6500K", "p": 29, "shape": "box", "w": 0.075, "h": 0.13, "d": 0.075, "body": "f8fafc", "lab": "f8fafc", "acc": "16a34a"},
	"kabel": {"n": "Stop kontak 4 lubang", "b": "KABELPRO", "s": "Stop Kontak\n4 lubang · 3 m", "p": 59, "shape": "box", "w": 0.1, "h": 0.28, "d": 0.065, "body": "f97316", "lab": "f97316", "acc": "1f2937"},
	"obeng": {"n": "Set obeng 6in1", "b": "TUKANG+", "s": "Set Obeng\n6 in 1", "p": 39, "shape": "box", "w": 0.15, "h": 0.24, "d": 0.035, "body": "dc2626", "lab": "dc2626", "acc": "fde68a"},
	"pembersih": {"n": "Pembersih lantai 800ml", "b": "KINCLONG", "s": "Pembersih Lantai\nlavender 800 ml", "p": 22, "shape": "box", "w": 0.1, "h": 0.25, "d": 0.065, "body": "7c3aed", "lab": "7c3aed", "acc": "f5d0fe"},
	"sarung": {"n": "Sarung tangan kerja", "b": "TANGANKU", "s": "Sarung Tangan\nKerja · L", "p": 19, "shape": "box", "w": 0.12, "h": 0.2, "d": 0.022, "body": "475569", "lab": "475569", "acc": "fb923c"},
	"ember": {"n": "Ember 15L", "glb": "ember", "p": 32, "w": 0.34, "h": 0.3, "d": 0.34},
	"wadah": {"n": "Kotak penyimpanan 20L", "glb": "wadah", "p": 59, "w": 0.42, "h": 0.3, "d": 0.34},
}

var atlas := ImageTexture.new()
var cells := {}           # pid -> Rect2 UV di atlas
var atlas_vp: SubViewport
var meshes := {}          # pid -> Mesh (untuk rak, keranjang, meja kasir)
var live := {}            # pid -> {mmi, cap, stand, body}
var _mm := {}             # pid -> Array[Transform3D] dekor
var act_bodies: Array = []
var pos_screen: Label3D
var pos_total: Label3D
var carton_mesh: Mesh
var iso := false          # kamera isometrik: dinding depan/kanan & plafon disembunyikan
var real := false         # latar hasil render Blender diproyeksikan ke geometri
var real_meta := {}
var _cuts: Array = []


func cut(n: Node3D) -> Node3D:
	_cuts.append(n)
	return n


func build() -> void:
	lib = (load(MODELS) as PackedScene).instantiate()
	_env_indoor()
	_make_atlas()
	_make_meshes()
	_room()
	_mall()
	_kasir()
	_gudang()
	_shelving()
	_decor_flush()
	if real:
		_real_extras()
	if iso:
		for n in _cuts:
			n.visible = false
		for n in find_children("*", "Label3D", true, false):
			if real:
				n.visible = false
	if real:
		_apply_projection()


# ------------------------------------------------------------------ versi REAL: latar render Blender
func _apply_projection() -> void:
	real_meta = JSON.parse_string(FileAccess.get_file_as_string("res://assets/real/azaka_bg.json"))
	var sh := Shader.new()
	sh.code = """shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled;
uniform sampler2D bg : source_color, filter_linear;
uniform vec3 c0;
uniform vec3 rx;
uniform vec3 uy;
uniform vec2 sz;
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec3 d = wp - c0;
	vec2 uv = vec2(0.5 + dot(d, rx) / sz.x, 0.5 - dot(d, uy) / sz.y);
	ALBEDO = texture(bg, uv).rgb;
}"""
	var m := ShaderMaterial.new()
	m.shader = sh
	m.set_shader_parameter("bg", load("res://assets/real/azaka_bg.png"))
	var b := real_basis()
	var t: Array = real_meta.target
	m.set_shader_parameter("c0", Vector3(t[0], t[1], t[2]))
	m.set_shader_parameter("rx", b.x)
	m.set_shader_parameter("uy", b.y)
	var res: Array = real_meta.res
	m.set_shader_parameter("sz", Vector2(real_meta.ortho, real_meta.ortho * res[1] / res[0]))
	var live_nodes := []
	for pid in live:
		live_nodes.append(live[pid].mmi)
	for n in find_children("*", "GeometryInstance3D", true, false):
		if n in live_nodes or not n.visible or n is Label3D:
			continue
		if n.has_meta("decal"):
			# decal AO/bayangan palsu tidak boleh ikut diproyeksikan (jadi kotak kuning)
			n.visible = false
			continue
		n.material_override = m
		n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	# layar latar di belakang semuanya: isi piksel yang tidak tertutup geometri
	var q := MeshInstance3D.new()
	var qm := QuadMesh.new()
	qm.size = Vector2(real_meta.ortho * 1.2, real_meta.ortho * 1.2)
	q.mesh = qm
	q.material_override = m
	var tg := Vector3(t[0], t[1], t[2])
	q.global_transform = Transform3D(b, tg - b.z * 25.0)
	add_child(q)


func real_basis() -> Basis:
	## basis kamera render (sama persis dengan kamera Blender)
	var yaw: float = real_meta.yaw
	var pitch: float = real_meta.pitch
	var off := Vector3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch))
	return Basis.looking_at(-off, Vector3.UP)


func _real_extras() -> void:
	## benda yang ada di render tapi belum ada di geometri: beri badan (tabrakan + kedalaman)
	var inv := flat(Color.WHITE)
	solid(Vector3(1.0, 0.6, 0.8), Vector3(5.4, 0.3, -2.55), inv)       # palet promo cat
	solid(Vector3(1.1, 0.62, 0.9), Vector3(8.95, 0.31, -7.2), inv)     # kardus menumpuk
	solid(Vector3(0.55, 1.1, 0.8), Vector3(8.3, 0.55, -7.05), inv)     # troli barang
	solid(Vector3(0.4, 1.3, 0.4), Vector3(0.9, 0.65, -0.6), inv)       # kipas berdiri
	solid(Vector3(0.34, 0.45, 0.34), Vector3(9.55, 0.22, -2.0), inv)   # tempat sampah
	solid(Vector3(0.36, 0.3, 0.36), Vector3(9.2, 0.15, -7.55), inv)    # ember pel
	# pintu gudang ditutup: ambil karton cukup di depan pintu
	solid(Vector3(1.2, 2.1, 0.1), Vector3(7.9, 1.05, -8.05), inv)


# ------------------------------------------------------------------ helper fisik
func solid(size: Vector3, pos: Vector3, mat: Material, rot_y := 0.0, parent: Node = null) -> MeshInstance3D:
	var mi := box(size, pos, mat, false, parent)
	mi.rotation.y = rot_y
	var sb := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var sh := BoxShape3D.new()
	sh.size = size
	cs.shape = sh
	sb.add_child(cs)
	mi.add_child(sb)
	return mi


func hotspot(id: String, size: Vector3, pos: Vector3, rot_y := 0.0) -> StaticBody3D:
	## area yang bisa ditunjuk (layer 2). tidak menghalangi jalan.
	var sb := StaticBody3D.new()
	sb.collision_layer = 2
	sb.collision_mask = 0
	sb.position = pos
	sb.rotation.y = rot_y
	sb.set_meta("act", id)
	var cs := CollisionShape3D.new()
	var sh := BoxShape3D.new()
	sh.size = size
	cs.shape = sh
	sb.add_child(cs)
	add_child(sb)
	act_bodies.append(sb)
	return sb


func ao(size: Vector2, pos: Vector3, rot := Vector3.ZERO, strength := 0.45) -> void:
	## bayangan sudut palsu (pengganti ambient occlusion di renderer Compatibility)
	if real:
		return  # di versi Real latar sudah dirender Blender; decal malah jadi kotak
	var g := Gradient.new()
	g.set_color(0, Color(0, 0, 0, strength))
	g.set_color(1, Color(0, 0, 0, 0))
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.fill_from = Vector2(0.5, 0.0)
	gt.fill_to = Vector2(0.5, 1.0)
	gt.width = 4
	gt.height = 64
	var m := StandardMaterial3D.new()
	m.albedo_texture = gt
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	var q := MeshInstance3D.new()
	var qm := PlaneMesh.new()
	qm.size = size
	q.mesh = qm
	q.material_override = m
	q.position = pos
	q.rotation = rot
	q.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	q.set_meta("decal", true)
	add_child(q)


func tex_grid(bg: Color, line: Color, px := 128, step := 128, lw := 2) -> ImageTexture:
	var img := Image.create(px, px, false, Image.FORMAT_RGB8)
	img.fill(bg)
	for i in px:
		for k in lw:
			img.set_pixel(i, k, line)
			img.set_pixel(k, i, line)
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)


func tile_floor(c: Color, tile := 0.6) -> StandardMaterial3D:
	## keramik polos mengilap: sedikit variasi warna per ubin + nat tipis
	var n := 256
	var img := Image.create(n, n, false, Image.FORMAT_RGB8)
	var noise := FastNoiseLite.new()
	noise.frequency = 0.02
	for y in n:
		for x in n:
			var v := noise.get_noise_2d(x, y) * 0.025
			var col := Color(c.r + v, c.g + v, c.b + v * 0.8)
			if x < 2 or y < 2:
				col = c.darkened(0.22)
			img.set_pixel(x, y, col)
	img.generate_mipmaps()
	var m := StandardMaterial3D.new()
	m.albedo_texture = ImageTexture.create_from_image(img)
	m.uv1_triplanar = true
	m.uv1_world_triplanar = true
	m.uv1_scale = Vector3.ONE / tile
	m.roughness = 0.28
	m.metallic_specular = 0.6
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	return m


func pegboard() -> StandardMaterial3D:
	var img := Image.create(32, 32, false, Image.FORMAT_RGB8)
	img.fill(Color("f3f4f6"))
	for y in range(14, 19):
		for x in range(14, 19):
			if Vector2(x - 16, y - 16).length() < 2.6:
				img.set_pixel(x, y, Color("6b7280"))
	img.generate_mipmaps()
	var m := StandardMaterial3D.new()
	m.albedo_texture = ImageTexture.create_from_image(img)
	m.uv1_triplanar = true
	m.uv1_world_triplanar = true
	m.uv1_scale = Vector3.ONE * 25.0
	m.roughness = 0.5
	m.metallic = 0.3
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	return m


# ------------------------------------------------------------------ cahaya
func _env_indoor() -> void:
	var we := WorldEnvironment.new()
	env = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("d9d4c9")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("e8e2d6")
	env.ambient_light_energy = 0.42
	env.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.0
	env.tonemap_white = 6.0
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.06
	env.adjustment_contrast = 1.05
	if real:
		env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
		env.adjustment_enabled = false
		env.background_color = Color("1d1f22")
		env.ambient_light_color = Color("f3dcc0")
		env.ambient_light_energy = 0.55
	we.environment = env
	add_child(we)
	# "matahari" = lampu atap mal yang sangat lebar: memberi bayangan lembut dari atas
	sun = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-68, 24, 0)
	sun.light_energy = 0.55
	sun.light_color = Color("fff6e8")
	sun.shadow_enabled = true
	sun.shadow_blur = 2.0
	sun.shadow_opacity = 0.75
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = 18.0
	add_child(sun)
	for p in [Vector3(2.5, 2.9, -2.5), Vector3(7.5, 2.9, -2.5), Vector3(2.5, 2.9, -6.2), Vector3(7.5, 2.9, -6.2), Vector3(5, 2.9, 3.0)]:
		var l := OmniLight3D.new()
		l.position = p
		l.omni_range = 7.5
		l.omni_attenuation = 1.2
		l.light_energy = 0.55
		l.light_color = Color("fff4e2")
		add_child(l)
		lights.append(l)


# ------------------------------------------------------------------ kemasan (atlas label digambar sekali)
func _make_atlas() -> void:
	atlas_vp = SubViewport.new()
	atlas_vp.size = Vector2i(1024, 768)
	atlas_vp.transparent_bg = false
	atlas_vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	add_child(atlas_vp)
	var root := Control.new()
	root.size = Vector2(1024, 768)
	atlas_vp.add_child(root)
	var bold := SystemFont.new()
	bold.font_weight = 800
	var i := 0
	for pid in PRODUCTS:
		var d: Dictionary = PRODUCTS[pid]
		if d.has("glb"):
			continue
		var cell := Rect2((i % 4) * 256, (i / 4) * 256, 256, 256)
		cells[pid] = Rect2(cell.position / Vector2(1024, 768), cell.size / Vector2(1024, 768))
		var bg := ColorRect.new()
		bg.color = Color(d.lab)
		bg.position = cell.position
		bg.size = cell.size
		root.add_child(bg)
		var band := ColorRect.new()
		band.color = Color(d.acc)
		band.position = cell.position + Vector2(0, 150)
		band.size = Vector2(256, 46)
		root.add_child(band)
		var dark := Color(d.lab).get_luminance() > 0.6
		var b := Label.new()
		b.text = d.b
		b.add_theme_font_override("font", bold)
		b.add_theme_font_size_override("font_size", 34 if d.b.length() < 9 else 27)
		b.add_theme_color_override("font_color", Color("111827") if dark else Color.WHITE)
		b.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		b.position = cell.position + Vector2(0, 30)
		b.size = Vector2(256, 50)
		root.add_child(b)
		var s := Label.new()
		s.text = d.s
		s.add_theme_font_size_override("font_size", 19)
		s.add_theme_color_override("font_color", Color("1f2937") if dark else Color(1, 1, 1, 0.92))
		s.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		s.position = cell.position + Vector2(0, 84)
		s.size = Vector2(256, 60)
		root.add_child(s)
		var p := Label.new()
		p.text = "SNI  ·  BARU"
		p.add_theme_font_size_override("font_size", 16)
		p.add_theme_color_override("font_color", Color("111827") if Color(d.acc).get_luminance() > 0.5 else Color.WHITE)
		p.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		p.position = cell.position + Vector2(0, 160)
		p.size = Vector2(256, 30)
		root.add_child(p)
		# barcode kecil
		var bc := ColorRect.new()
		bc.color = Color.WHITE
		bc.position = cell.position + Vector2(150, 206)
		bc.size = Vector2(90, 40)
		root.add_child(bc)
		for k in 22:
			var bar := ColorRect.new()
			bar.color = Color.BLACK
			bar.position = cell.position + Vector2(154 + k * 3.8, 210)
			bar.size = Vector2(1 + (k * 7 % 3), 30)
			root.add_child(bar)
		i += 1
	var blank := Image.create(4, 4, false, Image.FORMAT_RGBA8)
	blank.fill(Color(0.8, 0.8, 0.8))
	atlas.set_image(blank)
	_bake_atlas.call_deferred()


func _bake_atlas() -> void:
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	var img := atlas_vp.get_texture().get_image()
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--dump-atlas="):
			var out := arg.substr(13)
			img.save_png(out + ".png")
			var meta := {}
			for pid in cells:
				var r: Rect2 = cells[pid]
				meta[pid] = [r.position.x, r.position.y, r.size.x, r.size.y]
			var f := FileAccess.open(out + ".json", FileAccess.WRITE)
			f.store_string(JSON.stringify({"cells": meta, "products": PRODUCTS}))
			f.close()
	img.generate_mipmaps()
	atlas.set_image(img)
	atlas_vp.queue_free()


func _label_mat() -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_texture = atlas
	m.roughness = 0.45
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


func _make_meshes() -> void:
	var lm := _label_mat()
	for pid in PRODUCTS:
		var d: Dictionary = PRODUCTS[pid]
		if d.has("glb"):
			var src := lib.get_node_or_null(d.glb) as MeshInstance3D
			meshes[pid] = src.mesh if src else BoxMesh.new()
			continue
		var cap := flat(Color(d.body), 0.35, 0.4 if d.shape == "cyl" else 0.0)
		cap.cull_mode = BaseMaterial3D.CULL_DISABLED
		meshes[pid] = _cyl_mesh(d.r, d.h, cells[pid], lm, cap) if d.shape == "cyl" else _box_mesh(Vector3(d.w, d.h, d.d), cells[pid], lm, cap)
	# karton gudang
	var cm := BoxMesh.new()
	cm.size = Vector3(0.46, 0.3, 0.34)
	carton_mesh = cm


func _quad(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3, n: Vector3, ua: Vector2, ub: Vector2, uc: Vector2, ud: Vector2) -> void:
	for v in [[a, ua], [b, ub], [c, uc], [a, ua], [c, uc], [d, ud]]:
		st.set_normal(n)
		st.set_uv(v[1])
		st.add_vertex(v[0])


func _box_mesh(s: Vector3, cell: Rect2, lm: Material, cap: Material) -> ArrayMesh:
	var hx := s.x / 2
	var hz := s.z / 2
	var u0 := cell.position
	var u1 := cell.end
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	# depan & belakang: label penuh. samping: potongan tengah label
	_quad(st, Vector3(-hx, s.y, hz), Vector3(hx, s.y, hz), Vector3(hx, 0, hz), Vector3(-hx, 0, hz), Vector3(0, 0, 1), u0, Vector2(u1.x, u0.y), u1, Vector2(u0.x, u1.y))
	_quad(st, Vector3(hx, s.y, -hz), Vector3(-hx, s.y, -hz), Vector3(-hx, 0, -hz), Vector3(hx, 0, -hz), Vector3(0, 0, -1), u0, Vector2(u1.x, u0.y), u1, Vector2(u0.x, u1.y))
	var sx := lerpf(u0.x, u1.x, 0.42)
	var sx2 := lerpf(u0.x, u1.x, 0.58)
	_quad(st, Vector3(hx, s.y, hz), Vector3(hx, s.y, -hz), Vector3(hx, 0, -hz), Vector3(hx, 0, hz), Vector3(1, 0, 0), Vector2(sx, u0.y), Vector2(sx2, u0.y), Vector2(sx2, u1.y), Vector2(sx, u1.y))
	_quad(st, Vector3(-hx, s.y, -hz), Vector3(-hx, s.y, hz), Vector3(-hx, 0, hz), Vector3(-hx, 0, -hz), Vector3(-1, 0, 0), Vector2(sx, u0.y), Vector2(sx2, u0.y), Vector2(sx2, u1.y), Vector2(sx, u1.y))
	st.set_material(lm)
	var am := st.commit()
	var st2 := SurfaceTool.new()
	st2.begin(Mesh.PRIMITIVE_TRIANGLES)
	_quad(st2, Vector3(-hx, s.y, -hz), Vector3(hx, s.y, -hz), Vector3(hx, s.y, hz), Vector3(-hx, s.y, hz), Vector3.UP, Vector2.ZERO, Vector2.ZERO, Vector2.ZERO, Vector2.ZERO)
	_quad(st2, Vector3(-hx, 0, hz), Vector3(hx, 0, hz), Vector3(hx, 0, -hz), Vector3(-hx, 0, -hz), Vector3.DOWN, Vector2.ZERO, Vector2.ZERO, Vector2.ZERO, Vector2.ZERO)
	st2.set_material(cap)
	return st2.commit(am)


func _cyl_mesh(r: float, h: float, cell: Rect2, lm: Material, cap: Material, seg := 20) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var u0 := cell.position
	var u1 := cell.end
	var lab_lo := h * 0.08
	var lab_hi := h * 0.92
	for i in seg:
		var a0 := TAU * i / seg - PI / 2
		var a1 := TAU * (i + 1) / seg - PI / 2
		# label membungkus: depan (sudut 0..PI) penuh, belakang dicerminkan
		var t0 := float(i) / seg * 2.0
		var t1 := float(i + 1) / seg * 2.0
		var f0 := t0 if t0 <= 1.0 else 2.0 - t0
		var f1 := t1 if t1 <= 1.0 else 2.0 - t1
		var p0 := Vector3(cos(a0) * r, 0, -sin(a0) * r)
		var p1 := Vector3(cos(a1) * r, 0, -sin(a1) * r)
		var n0 := Vector3(cos(a0), 0, -sin(a0))
		var x0 := lerpf(u0.x, u1.x, f0)
		var x1 := lerpf(u0.x, u1.x, f1)
		_quad(st, p0 + Vector3(0, lab_hi, 0), p1 + Vector3(0, lab_hi, 0), p1 + Vector3(0, lab_lo, 0), p0 + Vector3(0, lab_lo, 0), n0, Vector2(x0, u0.y), Vector2(x1, u0.y), Vector2(x1, u1.y), Vector2(x0, u1.y))
	st.generate_normals()
	st.set_material(lm)
	var am := st.commit()
	var st2 := SurfaceTool.new()
	st2.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in seg:
		var a0 := TAU * i / seg
		var a1 := TAU * (i + 1) / seg
		var p0 := Vector3(cos(a0) * r, 0, -sin(a0) * r)
		var p1 := Vector3(cos(a1) * r, 0, -sin(a1) * r)
		var n0 := Vector3(cos(a0), 0, -sin(a0))
		_quad(st2, p0 + Vector3(0, lab_lo, 0), p1 + Vector3(0, lab_lo, 0), p1, p0, n0, Vector2.ZERO, Vector2.ZERO, Vector2.ZERO, Vector2.ZERO)
		_quad(st2, p0 + Vector3(0, h, 0), p1 + Vector3(0, h, 0), p1 + Vector3(0, lab_hi, 0), p0 + Vector3(0, lab_hi, 0), n0, Vector2.ZERO, Vector2.ZERO, Vector2.ZERO, Vector2.ZERO)
		for k in 3:
			st2.set_normal(Vector3.UP)
			st2.add_vertex([Vector3(0, h, 0), p0 + Vector3(0, h, 0), p1 + Vector3(0, h, 0)][k])
		for k in 3:
			st2.set_normal(Vector3.DOWN)
			st2.add_vertex([Vector3.ZERO, p1, p0][k])
	st2.set_material(cap)
	return st2.commit(am)


# ------------------------------------------------------------------ ruangan
func _room() -> void:
	var floor_m := tile_floor(Color("cfcac1"), 0.6)
	box(Vector3(10.2, 0.04, 8.2), Vector3(5, -0.02, -4), floor_m)
	var wall := pbr("Plaster001", 0.6, Color("f1eee8"))
	solid(Vector3(0.2, H, 8.4), Vector3(-0.1, H / 2, -4), wall)
	cut(solid(Vector3(0.2, H, 8.4), Vector3(10.1, H / 2, -4), wall))
	# dinding belakang dengan pintu gudang x 7.3..8.5
	solid(Vector3(7.4, H, 0.2), Vector3(3.6, H / 2, -8.1), wall)
	solid(Vector3(1.6, H, 0.2), Vector3(9.3, H / 2, -8.1), wall)
	solid(Vector3(1.2, H - 2.15, 0.2), Vector3(7.9, 2.15 + (H - 2.15) / 2, -8.1), wall)
	# plafon grid + panel LED
	var ceil_m := StandardMaterial3D.new()
	ceil_m.albedo_texture = tex_grid(Color("f4f3ef"), Color("c9c6bf"))
	ceil_m.uv1_triplanar = true
	ceil_m.uv1_world_triplanar = true
	ceil_m.uv1_scale = Vector3.ONE * (1.0 / 0.6)
	ceil_m.roughness = 0.9
	var c := cut(box(Vector3(10.2, 0.05, 8.2), Vector3(5, H + 0.02, -4), ceil_m))
	c.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var led := StandardMaterial3D.new()
	led.albedo_color = Color.WHITE
	led.emission_enabled = true
	led.emission = Color("fffaf0")
	led.emission_energy_multiplier = 1.6
	for x in [1.5, 3.9, 6.3, 8.7]:
		for z in [-1.5, -3.9, -6.3]:
			cut(box(Vector3(0.58, 0.02, 0.58), Vector3(x, H - 0.005, z), led)).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	# pita brand di atas dinding (teal) + list lantai
	var teal := flat(TEAL, 0.5)
	box(Vector3(0.02, 0.35, 8.0), Vector3(0.01, H - 0.3, -4), teal)
	cut(box(Vector3(0.02, 0.35, 8.0), Vector3(9.99, H - 0.3, -4), teal))
	box(Vector3(10.0, 0.35, 0.02), Vector3(5, H - 0.3, -7.99), teal)
	var skirt := flat(Color("4b5563"), 0.6)
	box(Vector3(0.015, 0.1, 8.0), Vector3(0.008, 0.05, -4), skirt)
	box(Vector3(0.015, 0.1, 8.0), Vector3(9.992, 0.05, -4), skirt)
	box(Vector3(10.0, 0.1, 0.015), Vector3(5, 0.05, -7.992), skirt)
	ao(Vector2(8.0, 0.5), Vector3(0.25, 0.003, -4), Vector3(0, 0, 0), 0.3)
	ao(Vector2(0.5, 8.0), Vector3(0.26, 0.003, -4), Vector3(0, PI / 2, 0), 0.3)
	ao(Vector2(0.5, 8.0), Vector3(9.74, 0.003, -4), Vector3(0, -PI / 2, 0), 0.3)
	ao(Vector2(10.0, 0.5), Vector3(5, 0.003, -7.74), Vector3(0, PI, 0), 0.3)
	# depan: kaca etalase + kusen, pintu x 7.2..8.6
	var glass := flat(Color(0.8, 0.9, 0.95, 0.12), 0.05)
	glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	var frame := flat(Color("30353c"), 0.35, 0.6)
	for seg in [[0.0, 7.2], [8.6, 10.0]]:
		var w: float = seg[1] - seg[0]
		cut(solid(Vector3(w, 2.5, 0.04), Vector3(seg[0] + w / 2, 1.25, 0), glass)).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		for k in range(int(w / 1.8) + 1):
			cut(box(Vector3(0.06, 2.5, 0.08), Vector3(seg[0] + min(k * 1.8, w), 1.25, 0), frame))
	cut(box(Vector3(10.0, 0.08, 0.1), Vector3(5, 2.5, 0), frame))
	cut(box(Vector3(10.2, H - 2.5, 0.25), Vector3(5, 2.5 + (H - 2.5) / 2, 0), flat(TEAL, 0.45)))
	var logo := label3d("AZAKA", Vector3(3.2, 2.83, 0.14), 150, Color.WHITE, Color(0, 0, 0, 0.25))
	logo.outline_size = 8
	label3d("express", Vector3(4.65, 2.72, 0.14), 70, Color("facc15"), Color(0, 0, 0, 0.2))
	# keset & sensor pintu
	box(Vector3(1.4, 0.012, 0.9), Vector3(7.9, 0.006, -0.6), flat(Color("374151"), 0.95))
	for x in [7.1, 8.7]:
		box(Vector3(0.08, 1.5, 0.35), Vector3(x, 0.75, -0.35), flat(Color("e5e7eb"), 0.3, 0.3))
	# keranjang belanja di dekat pintu
	for i in 5:
		model("keranjang", Vector3(9.4, i * 0.12, -0.55), 0.0)
	# jam dinding, poster promo, CCTV, AC
	if not iso:
		_clock(Vector3(9.97, 2.35, -2.2), -PI / 2)
	if not iso:
		_poster("PROMO GAJIAN\nDISKON s.d. 30%", Vector3(9.97, 1.95, -0.9), -PI / 2, Color("dc2626"))
	_poster("CEK HARGA DI\nMESIN KASIR", Vector3(0.03, 2.25, -3.9), PI / 2, TEAL)
	box(Vector3(0.9, 0.3, 0.22), Vector3(0.12, 2.75, -5.8), flat(Color("f8fafc"), 0.4)).rotation.y = 0.0
	box(Vector3(0.12, 0.08, 0.14), Vector3(9.9, 2.95, -7.9), flat(Color("111827"), 0.3))


func _clock(p: Vector3, ry: float) -> void:
	var cl := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.17
	cm.bottom_radius = 0.17
	cm.height = 0.04
	cl.mesh = cm
	cl.material_override = flat(Color("f8fafc"), 0.4)
	cl.position = p
	cl.rotation = Vector3(PI / 2, ry, 0)
	add_child(cl)
	var t := label3d("12\n9    3\n6", p + Vector3(0, 0, 0).rotated(Vector3.UP, ry) + Vector3(cos(ry + PI / 2), 0, -sin(ry + PI / 2)) * 0.025, 14, Color("111827"), Color(0, 0, 0, 0), false, ry - PI / 2)
	t.line_spacing = -2


func _poster(text: String, p: Vector3, ry: float, col: Color) -> void:
	var bd := box(Vector3(0.9, 0.62, 0.01), p, flat(col, 0.6))
	bd.rotation.y = ry
	var l := label3d(text, p + Vector3(sin(ry), 0, cos(ry)) * 0.01, 30, Color.WHITE, Color(0, 0, 0, 0.2), false, ry)
	l.width = 200


func _mall() -> void:
	## koridor mal di depan toko + deretan toko seberang
	box(Vector3(40, 0.04, 9), Vector3(5, -0.02, 4.5), tile_floor(Color("efece6"), 0.8))
	var wall := flat(Color("ece8e1"), 0.8)
	cut(box(Vector3(40, 4.2, 0.2), Vector3(5, 2.1, 7.6), wall))
	cut(box(Vector3(40, 0.1, 9), Vector3(5, 4.2, 4.5), flat(Color("f5f3ef"), 0.9))).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var shops := [["FURNIMA", Color("7c2d12"), -6.0], ["TOY KASTIL", Color("7e22ce"), 1.5], ["KOPI KAWAN", Color("44403c"), 8.0], ["FOOD COURT  →", Color("b91c1c"), 15.0]]
	for s in shops:
		cut(box(Vector3(6.4, 2.5, 0.05), Vector3(s[2], 1.25, 7.45), flat(Color(0.75, 0.85, 0.92, 0.5), 0.1)))
		cut(box(Vector3(6.4, 0.7, 0.15), Vector3(s[2], 2.9, 7.42), flat(s[1], 0.5)))
		label3d(s[0], Vector3(s[2], 2.9, 7.33), 90, Color.WHITE, Color(0, 0, 0, 0.2), false, PI)
	for x in [-14.0, -8.0, -2.0, 4.0, 10.0, 16.0, 22.0]:
		var l := cut(box(Vector3(1.2, 0.03, 0.3), Vector3(x, 4.14, 4.0), flat(Color.WHITE)))
		var lm := StandardMaterial3D.new()
		lm.emission_enabled = true
		lm.emission = Color("fff7e6")
		lm.emission_energy_multiplier = 2.0
		l.material_override = lm
	# pot tanaman & bangku koridor
	for x in [-1.5, 11.5]:
		var pot := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.32
		cm.bottom_radius = 0.24
		cm.height = 0.6
		pot.mesh = cm
		pot.material_override = flat(Color("57534e"), 0.7)
		pot.position = Vector3(x, 0.3, 1.2)
		add_child(pot)
		var leaf := MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = 0.5
		sm.height = 1.2
		leaf.mesh = sm
		leaf.material_override = flat(Color("3f7d3a"), 0.8)
		leaf.position = Vector3(x, 1.15, 1.2)
		add_child(leaf)
	solid(Vector3(30, 3, 0.2), Vector3(5, 1.5, 6.4), flat(Color(0, 0, 0, 0))).visible = false
	solid(Vector3(0.2, 3, 7), Vector3(-6.5, 1.5, 3.2), flat(Color(0, 0, 0, 0))).visible = false
	solid(Vector3(0.2, 3, 7), Vector3(16.5, 1.5, 3.2), flat(Color(0, 0, 0, 0))).visible = false


# ------------------------------------------------------------------ kasir
const COUNTER := Vector3(2.75, 0, -1.85)
const MON := Vector3(-0.12, 0, -0.72)   # pusat meja kasir (memanjang ke arah z)


func _kasir() -> void:
	var wood := pbr("WoodFloor051", 1.4, Color(0.95, 0.92, 0.88), 0.6)
	var c := COUNTER
	solid(Vector3(0.62, 0.92, 1.9), c + Vector3(0, 0.46, 0), wood)
	box(Vector3(0.7, 0.04, 1.98), c + Vector3(0, 0.94, 0), flat(Color("1f2329"), 0.3))
	box(Vector3(0.02, 0.5, 1.88), c + Vector3(0.315, 0.5, 0), flat(TEAL, 0.5))
	label3d("KASIR", c + Vector3(0.33, 0.55, 0), 60, Color.WHITE, Color(0, 0, 0, 0.2), false, PI / 2)
	# monitor POS menghadap kasir (-x), layar pelanggan kecil menghadap +x
	box(Vector3(0.05, 0.3, 0.05), c + MON + Vector3(0, 1.08, 0), flat(Color("111827"), 0.4))
	var mon := box(Vector3(0.05, 0.27, 0.4), c + MON + Vector3(0, 1.3, 0), flat(Color("111827"), 0.3))
	mon.rotation.y = 0.0
	var scr := StandardMaterial3D.new()
	scr.albedo_color = Color("0b1220")
	scr.emission_enabled = true
	scr.emission = Color("0f2a3a")
	scr.emission_energy_multiplier = 0.8
	box(Vector3(0.005, 0.24, 0.37), c + MON + Vector3(-0.028, 1.3, 0), scr)
	pos_screen = label3d("AZAKA POS\nSiap melayani", c + MON + Vector3(-0.032, 1.4, 0), 22, Color("a7f3d0"), Color(0, 0, 0, 0), false, -PI / 2)
	pos_screen.pixel_size = 0.0011
	pos_screen.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	pos_screen.vertical_alignment = VERTICAL_ALIGNMENT_TOP
	pos_screen.width = 320
	pos_screen.position.y = 1.41
	pos_total = label3d("Rp0", c + MON + Vector3(-0.032, 1.21, 0), 40, Color("fde68a"), Color(0, 0, 0, 0), false, -PI / 2)
	pos_total.pixel_size = 0.0011
	# layar pelanggan
	box(Vector3(0.04, 0.16, 0.26), c + Vector3(0.12, 1.08, -0.45), flat(Color("111827"), 0.3))
	# laci uang, scanner, printer struk, standee QRIS, kantong belanja
	box(Vector3(0.42, 0.12, 0.42), c + Vector3(-0.1, 0.89, 0.25), flat(Color("2b2f36"), 0.4, 0.4))
	box(Vector3(0.1, 0.16, 0.1), c + Vector3(-0.05, 1.04, 0.55), flat(Color("111827"), 0.4))
	box(Vector3(0.18, 0.12, 0.16), c + Vector3(-0.15, 1.02, -0.05), flat(Color("e5e7eb"), 0.5))
	var qr := box(Vector3(0.02, 0.26, 0.18), c + Vector3(0.22, 1.09, 0.75), flat(Color.WHITE, 0.5))
	qr.rotation.y = 0.0
	label3d("QRIS", c + Vector3(0.235, 1.17, 0.75), 26, Color("dc2626"), Color(0, 0, 0, 0), false, PI / 2)
	var qimg := Image.create(21, 21, false, Image.FORMAT_RGB8)
	qimg.fill(Color.WHITE)
	for y in 21:
		for x in 21:
			if (x * 7 + y * 13 + x * y) % 3 == 0 or (x < 7 and y < 7 and (x == 0 or y == 0 or x == 6 or y == 6 or (x > 1 and x < 5 and y > 1 and y < 5))):
				qimg.set_pixel(x, y, Color.BLACK)
	var qm := StandardMaterial3D.new()
	qm.albedo_texture = ImageTexture.create_from_image(qimg)
	qm.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	var qq := MeshInstance3D.new()
	var qp := QuadMesh.new()
	qp.size = Vector2(0.12, 0.12)
	qq.mesh = qp
	qq.material_override = qm
	qq.position = c + Vector3(0.232, 1.06, 0.75)
	qq.rotation.y = PI / 2
	add_child(qq)
	box(Vector3(0.36, 0.3, 0.02), c + Vector3(-0.2, 0.72, -0.96), flat(Color("fef3c7"), 0.9))
	# rak kecil di belakang kasir (barang kecil: baterai, lakban) + kursi
	solid(Vector3(0.35, 1.7, 1.8), Vector3(0.18, 0.85, -1.9), flat(Color("e5e7eb"), 0.4, 0.2))
	for lv in [0.6, 1.0, 1.4]:
		for z in range(8):
			var pid := "baterai" if lv > 0.9 else "lakban"
			if lv > 1.3:
				pid = "lampu"
			_decor_add(pid, Transform3D(Basis(Vector3.UP, PI / 2), Vector3(0.3, lv, -2.65 + z * 0.21)))
	box(Vector3(0.4, 0.04, 0.4), Vector3(1.3, 0.62, -2.6), flat(Color("111827"), 0.6))
	box(Vector3(0.05, 0.62, 0.05), Vector3(1.3, 0.31, -2.6), flat(Color("6b7280"), 0.3, 0.7))
	hotspot("kasir", Vector3(0.7, 0.5, 1.9), c + Vector3(0, 1.1, 0))
	ao(Vector2(1.9, 0.5), c + Vector3(0.55, 0.003, 0), Vector3(0, -PI / 2, 0), 0.35)


func counter_slot(i: int) -> Vector3:
	## posisi barang belanjaan di meja kasir (sisi pembeli)
	return COUNTER + Vector3(0.12 - (i / 4) * 0.16, 0.96, 0.6 - (i % 4) * 0.22)


# ------------------------------------------------------------------ gudang (di balik dinding belakang)
func _gudang() -> void:
	box(Vector3(10.2, 0.04, 3.2), Vector3(5, -0.02, -9.7), pbr("Concrete034", 0.5, Color(0.75, 0.75, 0.74)))
	var wall := pbr("Plaster001", 0.6, Color("e5e0d6"))
	solid(Vector3(10.2, H, 0.2), Vector3(5, H / 2, -11.3), wall)
	solid(Vector3(0.2, H, 3.4), Vector3(-0.1, H / 2, -9.6), wall)
	solid(Vector3(0.2, H, 3.4), Vector3(10.1, H / 2, -9.6), wall)
	box(Vector3(10.2, 0.05, 3.4), Vector3(5, H + 0.02, -9.6), flat(Color("d6d3d1"), 0.9)).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var l := OmniLight3D.new()
	l.position = Vector3(7.5, 2.8, -9.6)
	l.omni_range = 6.0
	l.light_energy = 0.7
	l.light_color = Color("fff1d6")
	add_child(l)
	label3d("GUDANG\nkhusus karyawan", Vector3(7.9, 2.4, -7.98), 34, Color.WHITE, Color("991b1b"))
	# rak besi + karton
	var steel := flat(Color("3f6fb5"), 0.5, 0.5)
	var cardboard := pbr("Plaster001", 1.0, Color("c79a5f"), 0.9)
	for rx in [5.6, 8.4]:
		for lv in [0.1, 0.9, 1.7]:
			box(Vector3(2.2, 0.04, 0.6), Vector3(rx, lv, -10.85), flat(Color("9ca3af"), 0.5, 0.5))
			for k in 4:
				var cb := box(Vector3(0.46, 0.3, 0.38), Vector3(rx - 0.8 + k * 0.53, lv + 0.17, -10.85), cardboard)
				cb.rotation.y = randf_range(-0.06, 0.06)
		for ux in [-1.08, 1.08]:
			box(Vector3(0.05, 2.0, 0.05), Vector3(rx + ux, 1.0, -10.6), steel)
			box(Vector3(0.05, 2.0, 0.05), Vector3(rx + ux, 1.0, -11.1), steel)
		solid(Vector3(2.2, 2.0, 0.65), Vector3(rx, 1.0, -10.85), flat(Color(0, 0, 0, 0))).visible = false
		if not real:
			hotspot("gudang", Vector3(2.2, 2.0, 0.7), Vector3(rx, 1.0, -10.8))
	if real:
		hotspot("gudang", Vector3(1.4, 2.0, 0.6), Vector3(7.9, 1.0, -7.75))
	# meja packing kecil di gudang (dipakai nanti untuk pesanan online)
	solid(Vector3(1.6, 0.85, 0.7), Vector3(2.0, 0.425, -10.85), pbr("WoodFloor051", 1.4, Color(0.9, 0.85, 0.8)))
	box(Vector3(0.3, 0.02, 0.3), Vector3(1.6, 0.86, -10.8), flat(Color("111827"), 0.4))
	label3d("MEJA PACKING", Vector3(2.0, 1.5, -11.19), 30, Color("1f2937"), Color(0, 0, 0, 0))
	ao(Vector2(10.0, 0.5), Vector3(5, 0.003, -11.0), Vector3(0, PI, 0), 0.35)


# ------------------------------------------------------------------ rak gondola
var _decor_t := {}


func _decor_flush() -> void:
	for pid in _decor_t:
		var m := MultiMesh.new()
		m.transform_format = MultiMesh.TRANSFORM_3D
		m.mesh = meshes.get(pid, lib.get_node_or_null(pid).mesh if lib.get_node_or_null(pid) else null)
		if m.mesh == null:
			continue
		var arr: Array = _decor_t[pid]
		m.instance_count = arr.size()
		for i in arr.size():
			m.set_instance_transform(i, arr[i])
		var mmi := MultiMeshInstance3D.new()
		mmi.multimesh = m
		add_child(mmi)


func _decor_add(pid: String, t: Transform3D) -> void:
	_decor_t.get_or_add(pid, []).append(t)


func bay(origin: Vector3, ry: float, pids: Array, title := "", live_pid := "") -> void:
	## satu modul rak 1 m. origin = tengah dasar sisi depan rak, ry = arah hadap (0 = menghadap +z).
	var b := Basis(Vector3.UP, ry)
	var fwd := b * Vector3(0, 0, 1)
	var right := b * Vector3(1, 0, 0)
	var base := origin - fwd * 0.22
	var white := flat(Color("f4f5f6"), 0.35, 0.25)
	var dark := flat(Color("3a3f46"), 0.5, 0.3)
	var mi := box(Vector3(BAY_W, 0.12, 0.44), base + Vector3(0, 0.06, 0), dark)
	mi.rotation.y = ry
	var back := box(Vector3(BAY_W, 1.75, 0.03), base - fwd * 0.21 + Vector3(0, 0.95, 0), pegboard())
	back.rotation.y = ry
	for s in [-0.5, 0.5]:
		var up := box(Vector3(0.04, 1.8, 0.05), base - fwd * 0.2 + right * s * BAY_W + Vector3(0, 0.9, 0), white)
		up.rotation.y = ry
	for lv in LEVELS:
		var sh := box(Vector3(BAY_W - 0.02, 0.025, 0.4), base + Vector3(0, lv - 0.015, 0), white)
		sh.rotation.y = ry
		var strip := box(Vector3(BAY_W - 0.02, 0.04, 0.008), base + fwd * 0.2 + Vector3(0, lv - 0.01, 0), flat(Color("fef08a"), 0.6))
		strip.rotation.y = ry
	if title != "":
		var hd := box(Vector3(BAY_W, 0.26, 0.03), base - fwd * 0.2 + Vector3(0, 1.98, 0), flat(TEAL, 0.5))
		hd.rotation.y = ry
		if not title.begins_with("-"):
			label3d(title, base - fwd * 0.18 + Vector3(0, 1.98, 0), 30, Color.WHITE, Color(0, 0, 0, 0.15), false, ry)
	# isi rak
	for li in LEVELS.size():
		var lv: float = LEVELS[li]
		var pid: String = pids[li % pids.size()]
		var d: Dictionary = PRODUCTS[pid]
		var w: float = d.w if d.has("w") else d.r * 2.0
		var dep: float = d.d if d.has("d") else d.r * 2.0
		var gap := 0.015
		var ncol: int = max(1, int((BAY_W - 0.06) / (w + gap)))
		var nrow: int = max(1, int(0.36 / (dep + 0.01)))
		var stack := 2 if d.has("glb") and lv < 0.3 else 1
		if d.has("glb"):
			nrow = 1
		var is_live: bool = pid == live_pid and lv in LIVE_LEVELS
		var arr: Array = []
		for r in nrow:
			for k in ncol:
				for sk in stack:
					var off := right * ((k - (ncol - 1) / 2.0) * (w + gap)) + fwd * (0.17 - dep / 2 - r * (dep + 0.01))
					var t := Transform3D(b, base + off + Vector3(0, lv + 0.012 + sk * d.h * 0.9, 0))
					if d.has("glb"):
						t = Transform3D(b.scaled(Vector3.ONE * 0.9), t.origin)
					arr.append(t)
		if is_live:
			var L: Dictionary = live.get_or_add(pid, {"t": [], "stand": origin + fwd * 0.75, "pos": origin + Vector3(0, 1.1, 0), "ry": ry})
			# barang depan duluan habis: urutkan dari belakang ke depan
			arr.reverse()
			L.t.append_array(arr)
		else:
			for t in arr:
				_decor_add(pid, t)
	if live_pid != "":
		hotspot("rak_" + live_pid, Vector3(BAY_W, 0.9, 0.45), base + Vector3(0, 1.3, 0), ry)
	# tubuh fisik
	var sb := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var sh := BoxShape3D.new()
	sh.size = Vector3(BAY_W, 1.9, 0.46)
	cs.shape = sh
	sb.add_child(cs)
	sb.position = base + Vector3(0, 0.95, 0)
	sb.rotation.y = ry
	add_child(sb)
	ao(Vector2(BAY_W, 0.35), origin + fwd * 0.16 + Vector3(0, 0.004, 0), Vector3(0, ry + PI, 0), 0.35)


func _shelving() -> void:
	# dinding kiri (menghadap +x): perkakas
	var L := PI / 2
	bay(Vector3(0.45, 0, -4.2), L, ["sarung", "obeng", "obeng", "sarung"], "-", "obeng")
	bay(Vector3(0.45, 0, -5.2), L, ["lakban", "sarung", "sarung", "lakban"], "PERKAKAS", "sarung")
	bay(Vector3(0.45, 0, -6.2), L, ["lakban", "lakban", "lakban", "obeng"], "-", "lakban")
	bay(Vector3(0.45, 0, -7.2), L, ["ember", "kabel", "kabel", "kabel"], "LISTRIK", "kabel")
	# pulau tengah 1 (x 4.0) dua sisi
	for z in [-4.0, -5.0, -6.0]:
		bay(Vector3(3.56, 0, z), -PI / 2, ["cat", "cat", "cat", "cat"] if z > -4.5 else (["lem", "lem", "lem", "lem"] if z > -5.5 else ["cat", "lem", "cat", "lem"]), "CAT & LEM" if z == -5.0 else "-", "cat" if z > -4.5 else ("lem" if z > -5.5 else ""))
		bay(Vector3(4.44, 0, z), PI / 2, ["lampu", "lampu", "baterai", "baterai"] if z > -4.5 else ["kabel", "lampu", "lampu", "lampu"], "LAMPU & BATERAI" if z == -5.0 else "-", "baterai" if z > -4.5 else ("lampu" if z > -5.5 else ""))
	# pulau tengah 2 (x 6.8)
	for z in [-4.0, -5.0, -6.0]:
		bay(Vector3(6.36, 0, z), -PI / 2, ["pembersih", "pembersih", "pembersih", "pembersih"] if z > -5.5 else ["nyamuk", "pembersih", "nyamuk", "pembersih"], "KEBERSIHAN" if z == -5.0 else "-", "pembersih" if z > -4.5 else "")
		bay(Vector3(7.24, 0, z), PI / 2, ["nyamuk", "nyamuk", "nyamuk", "nyamuk"] if z > -4.5 else ["lakban", "nyamuk", "nyamuk", "pembersih"], "RUMAH TANGGA" if z == -5.0 else "-", "nyamuk" if z > -4.5 else "")
	# dinding belakang (menghadap +z): perabot plastik
	for x in [1.0, 2.0, 3.0, 4.0, 5.0, 6.0]:
		var pids := ["ember", "wadah", "wadah", "ember"] if int(x) % 2 == 0 else ["wadah", "ember", "ember", "wadah"]
		var lp := ""
		if x == 3.0:
			lp = "ember"
		elif x == 4.0:
			lp = "wadah"
		bay(Vector3(x, 0, -7.55), 0.0, pids, "PENYIMPANAN" if x == 3.0 or x == 5.0 else "-", lp)
	# dinding kanan (menghadap -x)
	for z in ([] if iso else [-3.2, -4.2, -5.2, -6.2, -7.2]):
		bay(Vector3(9.55, 0, z), -PI / 2, ["kabel", "lampu", "baterai", "kabel"] if z > -5.0 else ["pembersih", "nyamuk", "sarung", "lakban"], "LISTRIK" if z == -4.2 else ("SERBA ADA" if z == -6.2 else "-"), "")
	# pasang MultiMesh stok live (pemain mengisi, pembeli mengambil)
	for pid in live:
		var L2: Dictionary = live[pid]
		var m := MultiMesh.new()
		m.transform_format = MultiMesh.TRANSFORM_3D
		m.mesh = meshes[pid]
		m.instance_count = L2.t.size()
		for i in L2.t.size():
			m.set_instance_transform(i, L2.t[i])
		var mmi := MultiMeshInstance3D.new()
		mmi.multimesh = m
		add_child(mmi)
		L2.mmi = mmi
		L2.cap = L2.t.size()
		# label harga di list rak
		var fwd := Basis(Vector3.UP, L2.ry) * Vector3(0, 0, 1)
		var tag := label3d("%s\nRp%s" % [PRODUCTS[pid].n, _rb(PRODUCTS[pid].p)], L2.stand - fwd * 0.762 + Vector3(0, 0.915, 0), 18, Color("111827"), Color(1, 1, 1, 0), false, L2.ry)
		tag.pixel_size = 0.0016


func _rb(x: float) -> String:
	var s := str(int(round(x * 1000)))
	var out := ""
	while s.length() > 3:
		out = "." + s.substr(s.length() - 3) + out
		s = s.substr(0, s.length() - 3)
	return s + out


func cap_of(pid: String) -> int:
	return live[pid].cap if live.has(pid) else 0


func set_stock(pid: String, n: int) -> void:
	if live.has(pid):
		(live[pid].mmi as MultiMeshInstance3D).multimesh.visible_instance_count = clamp(n, 0, live[pid].cap)

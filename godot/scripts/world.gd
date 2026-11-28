class_name World
extends Node3D
## Membangun dunia: toko AZAKA Express di Plaza Kawan Baru, gudang, ruang packing, parkiran, jalan.
## Satuan meter. Semua model dari Blender menghadap +Z.

const MODELS := "res://assets/models/rapirapi.glb"
const TEAL := Color("0f766e")
const YEL := Color("facc15")

## produk per sisi rak: [x_berdiri, x_barang, rotasi_y, [produk...]]
const FACES := [
	[6.8, 7.78, -PI / 2, ["palu", "obeng", "bor"]],
	[9.2, 8.22, PI / 2, ["cat", "lem", "kuas"]],
	[14.8, 15.78, -PI / 2, ["lampu", "kabel", "baterai"]],
	[17.2, 16.22, PI / 2, ["ember", "sapu", "wadah"]],
]
const CAP := 12
## barang kecil sedikit diperbesar biar kebaca dari kamera atas
const SCALE := {"palu": 1.5, "obeng": 1.6, "lem": 1.6, "kuas": 1.7, "baterai": 1.7, "lampu": 1.6, "kabel": 1.3, "bor": 1.3}

var lib: Node3D
var mm := {}            # produk -> MultiMeshInstance3D
var stand := {}         # produk -> Vector3 titik berdiri di depan rak
var solids: Array = []  # [x0, z0, x1, z1]
var lights: Array = []
var sun: DirectionalLight3D
var env: Environment
var promo_label: Label3D
var facade: Node3D
var _inside := false


func build() -> void:
	lib = (load(MODELS) as PackedScene).instantiate()
	_environment()
	_ground()
	_store()
	_shelves()
	_rooms()
	_plaza()
	_parking()


# ------------------------------------------------------------------ helper
func pbr(id: String, scale := 1.0, tint := Color.WHITE, rough := 1.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	var base := "res://assets/textures/%s/%s_1K-JPG_" % [id, id]
	m.albedo_texture = load(base + "Color.jpg")
	m.albedo_color = tint
	m.normal_enabled = true
	m.normal_texture = load(base + "NormalGL.jpg")
	m.roughness_texture = load(base + "Roughness.jpg")
	m.roughness = rough
	m.uv1_triplanar = true
	m.uv1_world_triplanar = true
	m.uv1_scale = Vector3.ONE * scale
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	return m


func flat(c: Color, rough := 0.7, metal := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	m.metallic = metal
	return m


func box(size: Vector3, pos: Vector3, mat: Material, solid := false, parent: Node = null) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.material_override = mat
	mi.position = pos
	(parent if parent else self).add_child(mi)
	if solid:
		solids.append([pos.x - size.x / 2, pos.z - size.z / 2, pos.x + size.x / 2, pos.z + size.z / 2])
	return mi


func model(name: String, pos: Vector3, rot_y := 0.0, scale := 1.0, parent: Node = null) -> MeshInstance3D:
	var src := lib.get_node_or_null(name) as MeshInstance3D
	if not src:
		push_warning("model hilang: " + name)
		return null
	var mi := MeshInstance3D.new()
	mi.mesh = src.mesh
	mi.position = pos
	mi.rotation.y = rot_y
	mi.scale = Vector3.ONE * scale
	(parent if parent else self).add_child(mi)
	return mi


func label3d(text: String, pos: Vector3, size := 64, col := Color.WHITE, outline := Color(0, 0, 0, 0.6), billboard := false, rot_y := 0.0) -> Label3D:
	var l := Label3D.new()
	l.text = text
	l.font_size = size
	l.pixel_size = 0.004
	l.modulate = col
	l.outline_modulate = outline
	l.outline_size = 10
	l.position = pos
	l.rotation.y = rot_y
	l.double_sided = false
	if billboard:
		l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	add_child(l)
	return l


# ------------------------------------------------------------------ lingkungan
func _environment() -> void:
	var we := WorldEnvironment.new()
	env = Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sm := ProceduralSkyMaterial.new()
	sm.sky_top_color = Color("4f8fd6")
	sm.sky_horizon_color = Color("cfe3f3")
	sm.ground_horizon_color = Color("cfe3f3")
	sm.ground_bottom_color = Color("6f7f5a")
	sky.sky_material = sm
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("b9c6d6")
	env.ambient_light_energy = 0.32
	env.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 0.9
	env.glow_enabled = false
	env.fog_enabled = true
	env.fog_light_color = Color("cfe3f3")
	env.fog_density = 0.004
	we.environment = env
	add_child(we)
	sun = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-52, 32, 0)
	sun.light_energy = 0.72
	sun.light_color = Color("fff3e0")
	sun.shadow_enabled = true
	sun.shadow_blur = 1.0
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = 32.0
	add_child(sun)


func _ground() -> void:
	box(Vector3(160, 0.05, 80), Vector3(12, -0.03, 10), pbr("Grass004", 0.35))
	box(Vector3(90, 0.06, 7), Vector3(12, 0.0, 3.4), pbr("PavingStones150", 0.6))
	box(Vector3(90, 0.06, 12), Vector3(12, 0.005, 12.8), pbr("Asphalt031", 0.25, Color(0.78, 0.78, 0.8)))
	box(Vector3(160, 0.06, 6), Vector3(12, 0.008, 21.8), pbr("Asphalt031", 0.25, Color(0.6, 0.6, 0.62)))
	for i in range(-18, 30):
		box(Vector3(1.8, 0.07, 0.14), Vector3(i * 3.6, 0.01, 21.8), flat(Color("f1f1ee"), 0.6))
	for i in range(-6, 13):
		box(Vector3(0.1, 0.07, 4.6), Vector3(i * 2.6 + 1.3, 0.01, 9.6), flat(Color("f5f5f2"), 0.6))
		box(Vector3(0.1, 0.07, 4.6), Vector3(i * 2.6 + 1.3, 0.01, 16.0), flat(Color("f5f5f2"), 0.6))
	box(Vector3(90, 0.18, 0.25), Vector3(12, 0.08, 6.9), flat(Color("9ca3af"), 0.8))


# ------------------------------------------------------------------ toko
func ribbed(c: Color, scale := 2.5) -> StandardMaterial3D:
	## panel bergelombang warna brand (fasad & pita atas dinding toko)
	var img := Image.create(32, 4, false, Image.FORMAT_RGB8)
	for x in 32:
		var k := 0.8 + 0.2 * cos(x / 32.0 * TAU * 2.0)
		for y in 4:
			img.set_pixel(x, y, Color(c.r * k, c.g * k, c.b * k))
	var m := StandardMaterial3D.new()
	m.albedo_texture = ImageTexture.create_from_image(img)
	m.roughness = 0.5
	m.metallic = 0.2
	m.uv1_triplanar = true
	m.uv1_world_triplanar = true
	m.uv1_scale = Vector3.ONE * scale
	return m


func _store() -> void:
	# lantai keramik abu-abu format besar (referensi: toko perkakas modern di mal)
	box(Vector3(24, 0.04, 16), Vector3(12, 0.02, -8), pbr("Tiles141", 0.22, Color(0.6, 0.61, 0.62), 0.8))
	var wall := pbr("Plaster001", 0.4, Color("eceae6"))
	box(Vector3(0.3, 4, 16), Vector3(0, 2, -8), wall, true)
	box(Vector3(0.3, 4, 16), Vector3(24, 2, -8), wall, true)
	box(Vector3(24.3, 4, 0.3), Vector3(12, 2, -16), wall, true)
	var rib := ribbed(TEAL)
	box(Vector3(23.6, 1.2, 0.05), Vector3(12, 3.35, -15.82), rib)
	box(Vector3(0.05, 1.2, 15.6), Vector3(0.18, 3.35, -8), rib)
	box(Vector3(0.05, 1.2, 15.6), Vector3(23.82, 3.35, -8), rib)
	# depan: kaca + kusen, pintu di tengah, fasad bergelombang + huruf timbul
	var glass := flat(Color(0.75, 0.88, 0.95, 0.16), 0.05)
	glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	for seg in [[0.0, 10.0], [14.0, 24.0]]:
		var w: float = seg[1] - seg[0]
		box(Vector3(w, 2.6, 0.05), Vector3(seg[0] + w / 2, 1.3, 0), glass, true)
		for k in range(int(w / 2) + 1):
			box(Vector3(0.07, 2.6, 0.1), Vector3(seg[0] + k * 2.0, 1.3, 0), flat(Color("2b2f36"), 0.4, 0.6))
	facade = Node3D.new()
	add_child(facade)
	box(Vector3(24.4, 1.4, 0.35), Vector3(12, 3.3, 0), ribbed(TEAL, 3.0), false, facade)
	var logo: Label3D = label3d("AZAKA", Vector3(12, 3.32, 0.22), 260, Color.WHITE, Color(0, 0, 0, 0.35))
	logo.outline_size = 18
	logo.reparent(facade)
	label3d("perkakas · rumah tangga · semua buat rumahmu", Vector3(12, 2.78, 0.22), 46, YEL, Color(0, 0, 0, 0.4)).reparent(facade)
	# standee promo digital & drop box
	box(Vector3(0.75, 1.9, 0.12), Vector3(9.4, 0.95, -0.55), flat(Color("111827"), 0.3))
	var scr := box(Vector3(0.66, 1.6, 0.02), Vector3(9.4, 1.0, -0.48), flat(Color.WHITE))
	var em := StandardMaterial3D.new()
	em.albedo_color = TEAL
	em.emission_enabled = true
	em.emission = Color("14b8a6")
	em.emission_energy_multiplier = 0.6
	scr.material_override = em
	label3d("PROMO\nHARI INI", Vector3(9.4, 1.25, -0.46), 44, Color.WHITE, Color(0, 0, 0, 0.4))
	box(Vector3(0.6, 1.0, 0.45), Vector3(14.7, 0.5, -0.75), flat(Color("15803d"), 0.5), true)
	label3d("DROP BOX\nE-WASTE", Vector3(14.7, 0.75, -0.52), 26, Color.WHITE, Color(0, 0, 0, 0.3))
	# lampu interior (hangat)
	for x in [6.0, 12.0, 18.0]:
		var l := OmniLight3D.new()
		l.position = Vector3(x, 3.4, -8.0)
		l.omni_range = 10.0
		l.light_energy = 0.32
		l.light_color = Color("fff1dc")
		add_child(l)
		lights.append(l)
	# kasir (2 meja, kasir 2 masih tutup) + papan KASIR
	model("kasir", Vector3(3.2, 0, -1.8))
	solids.append([2.25, -2.2, 4.15, -1.4])
	model("kasir", Vector3(6.2, 0, -1.8))
	solids.append([5.25, -2.2, 7.15, -1.4])
	box(Vector3(1.0, 0.3, 0.04), Vector3(6.2, 1.25, -1.42), flat(Color("dc2626"), 0.5))
	label3d("TUTUP", Vector3(6.2, 1.25, -1.39), 40, Color.WHITE)
	box(Vector3(5.0, 0.55, 0.08), Vector3(4.7, 3.0, -1.8), flat(TEAL, 0.5), false, facade)
	label3d("KASIR", Vector3(4.7, 3.0, -1.75), 90, Color.WHITE, Color(0, 0, 0, 0.2)).reparent(facade)
	model("gate", Vector3(12, 0, -0.6))
	for i in 3:
		model("troli", Vector3(8.4 - i * 0.18, 0, -0.9), PI / 2)
	for i in 5:
		model("keranjang", Vector3(15.3, i * 0.13, -0.8))
	box(Vector3(1.6, 0.9, 0.7), Vector3(21.0, 0.45, -1.8), flat(Color("e7e2d6"), 0.5), true)
	box(Vector3(1.62, 0.05, 0.72), Vector3(21.0, 0.92, -1.8), flat(Color("2b3036"), 0.35))
	box(Vector3(3.0, 0.5, 0.08), Vector3(21.0, 2.9, -1.8), flat(TEAL, 0.5), false, facade)
	label3d("LAYANAN PELANGGAN", Vector3(21.0, 2.9, -1.75), 52, Color.WHITE).reparent(facade)
	# podium bundar produk unggulan
	var pod := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.6
	cm.bottom_radius = 0.6
	cm.height = 0.45
	pod.mesh = cm
	pod.material_override = flat(Color("f3f4f6"), 0.4)
	pod.position = Vector3(17.2, 0.225, -2.1)
	add_child(pod)
	solids.append([16.6, -2.7, 17.8, -1.5])
	model("bor", Vector3(17.0, 0.46, -2.0), 0.4, 1.4)
	model("cat", Vector3(17.45, 0.46, -2.25), 0.0, 1.2)
	model("kabel", Vector3(16.95, 0.46, -2.4), 0.3, 1.2)


var _decor := {}


func _decor_add(pid: String, t: Transform3D) -> void:
	if not _decor.has(pid):
		_decor[pid] = []
	_decor[pid].append(t)


func _decor_build() -> void:
	for pid in _decor:
		var src := lib.get_node_or_null(pid) as MeshInstance3D
		if not src:
			continue
		var arr: Array = _decor[pid]
		var m := MultiMesh.new()
		m.transform_format = MultiMesh.TRANSFORM_3D
		m.mesh = src.mesh
		m.instance_count = arr.size()
		for i in arr.size():
			m.set_instance_transform(i, arr[i])
		var mmi := MultiMeshInstance3D.new()
		mmi.multimesh = m
		add_child(mmi)


func _wall_bays(start: Vector3, step: Vector3, n: int, rot: float, face: Vector3, items: Array, title: String) -> void:
	## rak dinding keliling (gondola menempel dinding), penuh stok + papan kategori
	for j in n:
		var p := start + step * j
		model("gondola", p, rot)
		var pid: String = items[j % items.size()]
		var along := step.normalized()
		var sc: float = SCALE.get(pid, 1.0)
		var dd: Array = [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42] if sc >= 1.2 else [-0.4, -0.13, 0.13, 0.4]
		for tier in [0.145, 0.545, 0.945, 1.345]:
			for d in dd:
				var r: float = atan2(face.x, face.z) + (PI / 2 if pid == "sapu" else 0.0)
				_decor_add(pid, Transform3D(Basis(Vector3.UP, r).scaled(Vector3.ONE * sc), p + face * 0.22 + along * d + Vector3(0, tier, 0)))
	var mid := start + step * (n - 1) * 0.5
	var board := box(Vector3(abs(step.x) * n + 0.06, 0.5, abs(step.z) * n + 0.06), mid + face * 0.2 + Vector3(0, 2.25, 0), flat(TEAL, 0.5))
	board.scale = Vector3.ONE
	label3d(title, mid + face * 0.3 + Vector3(0, 2.25, 0), 64, Color.WHITE, Color(0, 0, 0, 0.2), false, atan2(face.x, face.z))


func _shelves() -> void:
	for gx in [8.0, 16.0]:
		for j in 6:
			model("gondola", Vector3(gx, 0, -4.6 - 1.2 * j), PI / 2)
		model("endcap", Vector3(gx, 0, -3.7))
		solids.append([gx - 0.6, -11.25, gx + 0.6, -3.4])
	for f in FACES:
		var items: Array = f[3]
		for i in items.size():
			var pid: String = items[i]
			var zc := -5.2 - 2.4 * i
			stand[pid] = Vector3(f[0], 0, zc)
			var src := lib.get_node_or_null(pid) as MeshInstance3D
			if not src:
				continue
			var rot: float = f[2] + (PI / 2 if pid == "sapu" else 0.0)
			var mmi := MultiMeshInstance3D.new()
			var m := MultiMesh.new()
			m.transform_format = MultiMesh.TRANSFORM_3D
			m.mesh = src.mesh
			m.instance_count = CAP
			var k := 0
			for tier in [0.545, 0.945]:
				for dz in [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0]:
					m.set_instance_transform(k, Transform3D(Basis(Vector3.UP, rot).scaled(Vector3.ONE * SCALE.get(pid, 1.0)), Vector3(f[1], tier, zc + dz)))
					k += 1
			mmi.multimesh = m
			add_child(mmi)
			mm[pid] = mmi
			for tier in [0.145, 1.345]:  # stok cadangan di tingkat bawah & atas
				for dz in [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0]:
					_decor_add(pid, Transform3D(Basis(Vector3.UP, rot).scaled(Vector3.ONE * SCALE.get(pid, 1.0)), Vector3(f[1], tier, zc + dz)))
	# end-cap promo di ujung depan gondola
	for e in [[8.0, "cat"], [16.0, "lampu"]]:
		for tier in [0.145, 0.575, 1.005]:
			for dx in [-0.28, 0.0, 0.28]:
				_decor_add(e[1], Transform3D(Basis.IDENTITY, Vector3(e[0] + dx, tier, -3.7)))
	# rak dinding keliling
	_wall_bays(Vector3(0.62, 0, -3.9), Vector3(0, 0, -1.2), 7, PI / 2, Vector3(1, 0, 0), ["bor", "palu", "obeng", "kuas"], "PERKAKAS & PERTUKANGAN")
	_wall_bays(Vector3(23.38, 0, -3.9), Vector3(0, 0, -1.2), 7, PI / 2, Vector3(-1, 0, 0), ["lampu", "kabel", "baterai"], "LISTRIK & LAMPU")
	_wall_bays(Vector3(7.9, 0, -15.38), Vector3(1.2, 0, 0), 8, 0.0, Vector3(0, 0, 1), ["ember", "wadah", "sapu"], "KEBERSIHAN & PENYIMPANAN")
	solids.append([0.15, -12.0, 1.1, -3.3])
	solids.append([22.9, -12.0, 23.85, -3.3])
	solids.append([7.2, -15.85, 16.8, -14.9])
	_decor_build()
	for a in [["Lorong 1 · Perkakas", 5.8], ["Lorong 2 · Cat & Lem | Listrik", 12.0], ["Lorong 3 · Rumah Tangga", 20.0]]:
		var bd := box(Vector3(3.2, 0.42, 0.06), Vector3(a[1], 3.05, -7.6), flat(Color.WHITE, 0.4))
		bd.rotation.y = 0.0
		label3d(a[0], Vector3(a[1], 3.05, -7.56), 40, Color("0f172a"), Color(1, 1, 1, 0))
	promo_label = label3d("PROMO", Vector3(8.0, 1.97, -3.44), 40, Color.WHITE, Color("dc2626"))


func set_inside(v: bool) -> void:
	if v != _inside:
		_inside = v
		facade.visible = not v


func set_stock(pid: String, n: int) -> void:
	if mm.has(pid):
		(mm[pid] as MultiMeshInstance3D).multimesh.visible_instance_count = clamp(n, 0, CAP)


func _rooms() -> void:
	var wall := pbr("Plaster001", 0.4, Color("ece7dc"))
	# gudang (kiri belakang)
	box(Vector3(4.8, 3.2, 0.25), Vector3(2.4, 1.6, -12.6), wall, true)
	box(Vector3(0.9, 3.2, 0.25), Vector3(6.65, 1.6, -12.6), wall, true)
	box(Vector3(0.25, 3.2, 3.4), Vector3(7.0, 1.6, -14.3), wall, true)
	box(Vector3(7, 0.045, 3.4), Vector3(3.5, 0.025, -14.3), pbr("Concrete034", 0.5))
	model("rakgudang", Vector3(2.5, 0, -15.2))
	solids.append([1.1, -15.8, 3.9, -14.6])
	model("palet", Vector3(5.6, 0, -14.9))
	solids.append([4.9, -15.5, 6.3, -14.3])
	label3d("GUDANG", Vector3(5.5, 2.6, -12.45), 48, Color.WHITE, Color(0, 0, 0, 0.7))
	# ruang packing & loker (kanan belakang)
	box(Vector3(1.2, 3.2, 0.25), Vector3(17.6, 1.6, -12.6), wall, true)
	box(Vector3(4.4, 3.2, 0.25), Vector3(21.8, 1.6, -12.6), wall, true)
	box(Vector3(0.25, 3.2, 3.4), Vector3(17.0, 1.6, -14.3), wall, true)
	box(Vector3(7, 0.045, 3.4), Vector3(20.5, 0.025, -14.3), pbr("WoodFloor051", 0.5))
	var wood := pbr("WoodFloor051", 1.0, Color(1, 0.95, 0.9))
	box(Vector3(2.2, 0.06, 0.9), Vector3(21.5, 0.9, -15.3), wood, true)
	for dx in [-1.0, 1.0]:
		for dz in [-0.35, 0.35]:
			box(Vector3(0.06, 0.9, 0.06), Vector3(21.5 + dx, 0.45, -15.3 + dz), flat(Color("2b2f36"), 0.5, 0.5))
	box(Vector3(0.5, 0.35, 0.4), Vector3(20.8, 1.1, -15.4), flat(Color("c69a62"), 0.85))
	box(Vector3(0.5, 0.2, 0.35), Vector3(22.2, 1.03, -15.45), flat(Color("e5e7eb"), 0.4))
	for i in 4:
		box(Vector3(0.45, 1.9, 0.5), Vector3(23.6, 0.95, -15.4 + i * 0.52), flat(Color("8a939e"), 0.4, 0.6), true)
	label3d("PACKING & LOKER", Vector3(18.9, 2.6, -12.45), 40, Color.WHITE, Color(0, 0, 0, 0.7))


func _plaza() -> void:
	var wall := pbr("Plaster001", 0.3, Color("e8e2d6"))
	box(Vector3(30, 7, 16), Vector3(-15, 3.5, -8), wall, true)
	box(Vector3(30, 7, 16), Vector3(39, 3.5, -8), wall, true)
	box(Vector3(84, 4, 1), Vector3(12, 6.5, -16.5), wall)
	label3d("PLAZA KAWAN BARU", Vector3(12, 7.4, -15.9), 200, Color("1f2937"), Color(1, 1, 1, 0.7))
	var shops := [["FURNIMA", "segera hadir", Color("7c2d12"), -9.0], ["FOOD COURT", "makan & ngopi", Color("b45309"), -23.0],
		["TOY KASTIL", "segera hadir", Color("7c3aed"), 32.0], ["KOPI KAWAN", "buka 08.00", Color("065f46"), 46.0]]
	for sh in shops:
		var x: float = sh[3]
		var glass := flat(Color(0.2, 0.25, 0.3, 0.85), 0.1)
		glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		box(Vector3(11, 2.6, 0.06), Vector3(x, 1.3, 0.02), glass)
		box(Vector3(12, 1.2, 0.3), Vector3(x, 3.3, 0.05), flat(sh[2], 0.6))
		label3d(sh[0], Vector3(x, 3.38, 0.25), 120, Color.WHITE, Color(0, 0, 0, 0.3))
		label3d(sh[1], Vector3(x, 2.9, 0.25), 40, Color("fde68a"))
	for x in [-26.0, -18.0, -2.0, 26.0, 36.0, 50.0]:
		_palm(Vector3(x, 0, 5.6))
	for x in [-10.0, 6.0, 20.0, 34.0]:
		box(Vector3(0.12, 5, 0.12), Vector3(x, 2.5, 6.6), flat(Color("4b5563"), 0.5, 0.6))
		box(Vector3(0.9, 0.12, 0.3), Vector3(x, 5.0, 6.4), flat(Color("4b5563"), 0.5, 0.6))


func _palm(p: Vector3) -> void:
	var trunk := flat(Color("8a6a3d"), 0.9)
	for i in 6:
		var mi := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.16 - i * 0.01
		cm.bottom_radius = 0.18 - i * 0.01
		cm.height = 0.9
		mi.mesh = cm
		mi.material_override = trunk
		mi.position = p + Vector3(pow(i / 6.0, 1.6) * 0.5, 0.45 + i * 0.85, 0)
		add_child(mi)
	var crown := Node3D.new()
	crown.position = p + Vector3(0.5, 5.2, 0)
	add_child(crown)
	var leaf := flat(Color("3f8f3a"), 0.8)
	for i in 9:
		var piv := Node3D.new()
		piv.rotation.y = i * TAU / 9
		crown.add_child(piv)
		var b := box(Vector3(0.45, 0.04, 2.4), Vector3(0, -0.3, 1.1), leaf, false, piv)
		b.rotation.x = 0.5


func _parking() -> void:
	var cols := [Color("b91c1c"), Color("e5e7eb"), Color("1f2937"), Color("2563eb"), Color("9ca3af")]
	var spots := [[-4.0, 9.6], [1.3, 9.6], [6.5, 9.6], [19.0, 9.6], [24.2, 9.6], [-1.3, 16.0], [9.1, 16.0], [27.0, 16.0]]
	for i in spots.size():
		var sp: Array = spots[i]
		var car := model("mobil", Vector3(sp[0], 0, sp[1]), PI if sp[1] < 12 else 0.0)
		if car:
			var m := flat(cols[i % cols.size()], 0.25, 0.4)
			car.set_surface_override_material(0, m)
		solids.append([sp[0] - 0.9, sp[1] - 2.0, sp[0] + 0.9, sp[1] + 2.0])

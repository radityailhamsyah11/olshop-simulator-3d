extends Node3D
## Karier di Plaza — kamera isometrik, dua gaya grafis:
##   REAL    : latar toko dirender di Blender (Cycles), karakter & stok digambar langsung di atasnya
##   DIORAMA : toko dibangun langsung di Godot (ringan)
## Hari pertama di AZAKA Express: layani kasir (scan, kembalian, cek QRIS), isi rak dari gudang.

const SPEED := 1.45
const DAY_LEN := 420.0  # detik nyata untuk 08:00–17:00
const CHARS := "res://assets/characters/%s.glb"
const ICONS := "res://assets/real/icons/%s.png"
const LOOKS := ["extra1", "extra2", "extra3", "extra4", "somad", "lina", "hendra", "bayu"]
const LOYAL := {"somad": "Pak Haji Somad", "lina": "Bu Lina", "hendra": "Koh Hendra", "bayu": "Mas Bayu"}
const NAMES := ["Rina", "Budi", "Sari", "Dimas", "Putri", "Joko", "Ayu", "Fajar", "Wulan", "Agus"]
const NODES := {
	"oL": Vector3(-3.0, 0, 2.6), "oR": Vector3(13.0, 0, 2.6), "mall": Vector3(7.9, 0, 2.0),
	"door": Vector3(7.9, 0, 0.5), "in": Vector3(7.9, 0, -1.3),
	"fA": Vector3(1.9, 0, -3.15), "fB": Vector3(5.4, 0, -3.15), "fC": Vector3(8.4, 0, -3.15),
	"bA": Vector3(1.9, 0, -6.95), "bB": Vector3(5.4, 0, -6.95), "bC": Vector3(8.4, 0, -6.95),
}
const EDGES := [["oL", "mall"], ["oR", "mall"], ["mall", "door"], ["door", "in"], ["in", "fC"], ["in", "fB"],
	["fA", "fB"], ["fB", "fC"], ["fA", "bA"], ["fB", "bB"], ["fC", "bC"], ["bA", "bB"], ["bB", "bC"]]
const QUEUE := [Vector3(3.45, 0, -1.85), Vector3(4.35, 0, -1.85), Vector3(5.25, 0, -1.85), Vector3(6.15, 0, -1.85), Vector3(7.05, 0, -1.85)]
const DENOM := [100, 50, 20, 10, 5, 2, 1, 0.5]   # ribuan rupiah
const STAND_KASIR := Vector3(1.75, 0, -1.85)

var store: Store
var ui: GameUI
var cam: Camera3D
var body: CharacterBody3D
var player: Actor
var gfx := "real"
var started := false
var tsec := 0.0
var day := 1
var money := 350.0     # uang pribadi (ribuan)
var selisih := 0.0     # selisih kas (dipotong dari gaji)
var energy := 100.0
var shelf := {}
var gudang := {}
var carry_pid := ""
var drawer: Array = []   # sisa lembar per nominal (sejajar DENOM), ribuan
var carry_units := 0
var carry_box: MeshInstance3D
var customers: Array = []
var pool: Array = []
var spawn_t := 3.0
var sales := 0.0
var served := 0
var pname := "Raka"
var target := ""          # hotspot terdekat
var hold_t := 0.0
var counter_items: Array = []   # [{node, pid, scanned}]
var pos_lines: Array = []
var pos_sum := 0.0
var fps_l: Label
var shot_path := ""
var shot_t := 0.0
var touch := false
var menu_t := 0.0
var auto := false
var zoom := 1.0
var cam_center := Vector3(4.9, 0.6, -4.0)
var tap_target = null
var blob_tex: ImageTexture


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--gfx="):
			gfx = a.substr(6)
	if OS.has_feature("web"):
		var q = JavaScriptBridge.eval("new URLSearchParams(location.search).get('gfx') || ''")
		if q is String and q != "":
			gfx = q
	_build_world()
	cam = Camera3D.new()
	cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	cam.keep_aspect = Camera3D.KEEP_WIDTH
	cam.near = 1.0
	cam.far = 120.0
	add_child(cam)
	ui = GameUI.new()
	add_child(ui)
	ui.start_pressed.connect(_start)
	ui.action_pressed.connect(_act)
	ui.gfx_changed.connect(func(g: String):
		if g != gfx:
			gfx = g
			_build_world())
	ui.set_gfx(gfx)
	ui.phone_pressed.connect(func(): ui.toast("HP: chat grup toko & tugas dari Bu Ratna menyusul di versi berikutnya"))
	touch = OS.has_feature("mobile") or OS.has_feature("web_android") or OS.has_feature("web_ios")
	blob_tex = _make_blob_tex()
	for look in LOOKS:
		var a := Actor.new()
		add_child(a)
		a.setup(CHARS % look)
		_blob(a)
		a.set_active(false)
		a.set_meta("look", look)
		pool.append(a)
	fps_l = Label.new()
	fps_l.position = Vector2(14, 120)
	fps_l.add_theme_color_override("font_color", Color.WHITE)
	fps_l.add_theme_color_override("font_outline_color", Color.BLACK)
	fps_l.add_theme_constant_override("outline_size", 6)
	ui.add_child(fps_l)
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--shot="):
			shot_path = a.substr(7)
		if a == "--selftest":
			set_meta("selftest", true)
		if a.begins_with("--wait="):
			set_meta("wait", float(a.substr(7)))
		if a.begins_with("--zoom="):
			zoom = float(a.substr(7))
		if a.begins_with("--auto"):
			auto = true
			_start.call_deferred("Raka", "f" if a == "--auto=f" else "m")
	for i in 2:
		_spawn_customer()


func _build_world() -> void:
	var keep := {}
	if store:
		for pid in shelf:
			keep[pid] = shelf[pid]
		store.queue_free()
	store = Store.new()
	store.iso = true
	store.real = gfx == "real"
	add_child(store)
	store.build()
	for pid in store.live:
		if not shelf.has(pid):
			shelf[pid] = int(store.cap_of(pid) * randf_range(0.35, 0.7))
			gudang[pid] = 3 * store.cap_of(pid)
		store.set_stock(pid, shelf[pid])
	if not body:
		body = CharacterBody3D.new()
		var cs := CollisionShape3D.new()
		var cap := CapsuleShape3D.new()
		cap.radius = 0.26
		cap.height = 1.7
		cs.shape = cap
		cs.position.y = 0.85
		body.add_child(cs)
		body.position = STAND_KASIR
		add_child(body)


func _make_blob_tex() -> ImageTexture:
	## bayangan kontak: bulatan hitam lembut (alpha) supaya karakter tidak "melayang"
	var n := 128
	var img := Image.create(n, n, false, Image.FORMAT_RGBA8)
	var c := Vector2(n - 1, n - 1) * 0.5
	for y in n:
		for x in n:
			var d: float = Vector2(x, y).distance_to(c) / (n * 0.5)
			var a: float = clampf(1.0 - d, 0.0, 1.0)
			a = a * a * (3.0 - 2.0 * a)
			img.set_pixel(x, y, Color(0.06, 0.05, 0.04, a * 0.62))
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)


func _blob(a: Node3D) -> void:
	var q := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(0.8, 0.8)
	q.mesh = pm
	var m := StandardMaterial3D.new()
	m.albedo_texture = blob_tex
	m.albedo_color = Color(1, 1, 1, 1)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.no_depth_test = false
	m.render_priority = 1
	q.material_override = m
	q.position.y = 0.016
	q.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	a.add_child(q)


func _npc_carry(a: Actor, pid: String) -> void:
	_npc_carry_clear(a)
	if not store.meshes.has(pid):
		return
	var mi := MeshInstance3D.new()
	mi.name = "carry_item"
	mi.mesh = store.meshes[pid]
	if store.PRODUCTS[pid].has("glb"):
		mi.scale = Vector3.ONE * 0.8
	mi.position = Vector3(0, -0.14, 0)
	mi.rotation.y = PI
	a.carry_node.add_child(mi)


func _npc_carry_clear(a: Actor) -> void:
	var n := a.carry_node.get_node_or_null("carry_item")
	if n:
		n.queue_free()


func _start(name: String, gender: String) -> void:
	pname = name
	player = Actor.new()
	body.add_child(player)
	player.setup(CHARS % ("player_m" if gender == "m" else "player_f"))
	_blob(player)
	player.rotation.y = PI / 2
	carry_box = MeshInstance3D.new()
	var cbm := BoxMesh.new()
	cbm.size = Vector3(0.52, 0.36, 0.4)
	carry_box.mesh = cbm
	carry_box.material_override = store.flat(Color("c39258"), 0.85)
	carry_box.rotation.x = -0.12
	carry_box.visible = false
	player.carry_node.add_child(carry_box)
	# modal awal laci Rp300.000 (100rb,50rb,20rb,10rb,5rb,2rb,1rb,500)
	drawer = [1, 2, 2, 2, 2, 5, 15, 10]
	started = true
	ui.show_game(touch)
	ui.toast("Selamat datang, " + pname + "! Hari pertama di AZAKA Express.", "good")
	ui.toast("Hari ini kamu sendirian. Jaga kasir, isi rak dari gudang.")
	ui.toast("Kas awal laci: Rp%s dalam pecahan lengkap." % _rb(_kas()), "good")


# ------------------------------------------------------------------ loop
func _process(dt: float) -> void:
	if started:
		tsec += dt
		energy = max(0.0, energy - dt * 0.04)
		_near()
		_update_hud()
		if hold_t > 0.0:
			hold_t -= dt
		if _action_held() and target.begins_with("rak_") and hold_t <= 0.0 and carry_pid != "":
			_act()
	else:
		menu_t += dt
	_update_customers(dt)
	_update_camera(dt)
	if shot_path != "":
		shot_t += dt
		if shot_t > float(get_meta("wait", 7.0)):
			get_viewport().get_texture().get_image().save_png(shot_path)
			get_tree().quit()
			shot_path = ""
	fps_l.text = "%d fps" % Engine.get_frames_per_second()
	if has_meta("selftest"):
		_selftest(dt)


var _st := 0
var _stt := 0.0


func _selftest(dt: float) -> void:
	## uji otomatis alur kasir & isi rak (dipanggil lewat --selftest)
	_stt += dt
	if _st == 0 and _front_customer() != null and counter_items.size() > 0 and _stt > 1.0:
		_open_kasir()
		for it in counter_items:
			_scan(it)
		_st = 1
		_stt = 0.0
	elif _st == 1 and _stt > 1.0:
		_front_customer().pay = "cash"
		_payment()
		print("ST modal tunai dibuka: ", ui.modal_open(), " total ", pos_sum)
		_st = 2
		_stt = 0.0
	elif _st == 2 and _stt > 1.0:
		_finish_sale(_front_customer(), pos_sum, true)
		print("ST jual selesai. served=", served, " sales=", sales)
		_st = 3
		_stt = 0.0
	elif _st == 3 and _front_customer() != null and _unscanned() > 0 and _stt > 1.0:
		for it in counter_items:
			_scan(it)
		_front_customer().pay = "qris"
		_payment()
		print("ST modal qris dibuka: ", ui.modal_open())
		_st = 4
		_stt = 0.0
	elif _st == 4 and _stt > 2.5:
		_finish_sale(_front_customer(), pos_sum, true)
		var pid: String = shelf.keys()[0]
		carry_pid = pid
		carry_units = 5
		var before: int = shelf[pid]
		for i in 6:
			_restock(pid)
		print("ST restock ", pid, " ", before, " -> ", shelf[pid], " carry=", carry_pid)
		get_tree().quit()


func _physics_process(dt: float) -> void:
	if not started or not player:
		return
	var inp := Vector2.ZERO
	if not ui.modal_open():
		if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT): inp.x += 1
		if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT): inp.x -= 1
		if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN): inp.y += 1
		if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP): inp.y -= 1
		inp += ui.joy.vec
	inp = inp.limit_length(1.0)
	var r := cam.global_basis.x
	var f := -cam.global_basis.z
	r.y = 0
	f.y = 0
	var dir := r.normalized() * inp.x - f.normalized() * inp.y
	if dir.length() < 0.05 and tap_target != null:
		var d: Vector3 = tap_target - body.position
		d.y = 0
		if d.length() > 0.15:
			dir = d.normalized()
		else:
			tap_target = null
	elif dir.length() >= 0.05:
		tap_target = null
	var sp := SPEED * (0.85 if carry_pid != "" else 1.0) * (0.8 if energy < 15 else 1.0)
	var old := body.position
	body.velocity = Vector3(dir.x * sp, 0, dir.z * sp)
	body.move_and_slide()
	for c in customers:
		var a: Actor = c.actor
		var dd := Vector2(body.position.x - a.position.x, body.position.z - a.position.z)
		if dd.length() < 0.5 and dd.length() > 0.001:
			var push := dd.normalized() * (0.5 - dd.length())
			body.position += Vector3(push.x, 0, push.y)
	var moved := (body.position - old).length()
	player.moving = moved > sp * dt * 0.2
	if player.moving:
		player.face(body.position - old, dt, 12.0)
	elif tap_target != null and moved < sp * dt * 0.1:
		tap_target = null
	player.carrying = carry_pid != ""
	player.cur_speed = moved / max(dt, 0.001)
	player._bob(1.0 if player.moving else 0.0, dt)
	player.update_anim(moved / max(dt, 0.001))


func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed:
		if e.button_index == MOUSE_BUTTON_WHEEL_UP:
			zoom = clamp(zoom * 1.1, 1.0, 1.8)
		elif e.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			zoom = clamp(zoom / 1.1, 1.0, 1.8)
	if e is InputEventMagnifyGesture:
		zoom = clamp(zoom * e.factor, 1.0, 1.8)
	if not started or ui.modal_open():
		return
	var pressed := false
	var pos := Vector2.ZERO
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
		pressed = true
		pos = e.position
	elif e is InputEventScreenTouch and e.pressed:
		pressed = true
		pos = e.position
	if pressed:
		# ketuk lantai = jalan ke situ
		var from := cam.project_ray_origin(pos)
		var dir := cam.project_ray_normal(pos)
		if abs(dir.y) > 0.001:
			var t := -from.y / dir.y
			if t > 0:
				tap_target = from + dir * t
	if e is InputEventKey and e.pressed and not e.echo:
		if e.physical_keycode == KEY_E or e.physical_keycode == KEY_SPACE or e.physical_keycode == KEY_ENTER:
			_act()


func _action_held() -> bool:
	if ui.modal_open():
		return false
	return Input.is_physical_key_pressed(KEY_E) or Input.is_physical_key_pressed(KEY_SPACE) or ui.act_btn.button_pressed


func _near() -> void:
	## hotspot terdekat dari kaki pemain (jarak ke kotak hotspot, bidang datar)
	var best := ""
	var bd := 0.75
	for sb in store.act_bodies:
		if not is_instance_valid(sb):
			continue
		var cs: CollisionShape3D = sb.get_child(0)
		var half: Vector3 = (cs.shape as BoxShape3D).size / 2
		var lp: Vector3 = sb.global_transform.affine_inverse() * body.position
		var q := Vector3(max(abs(lp.x) - half.x, 0), 0, max(abs(lp.z) - half.z, 0))
		var d := q.length()
		if d < bd:
			bd = d
			best = sb.get_meta("act")
	if best == "" and body.position.distance_to(STAND_KASIR) < 0.9:
		best = "kasir"
	target = best
	ui.set_action(_label_for(target))


func _label_for(t: String) -> String:
	if t == "":
		return ""
	if t == "gudang":
		if carry_pid == "":
			return "Ambil karton di gudang"
		return "Titipkan karton %s (%d pcs)" % [store.PRODUCTS[carry_pid].n, carry_units]
	if t == "kasir":
		var c = _front_customer()
		if c == null:
			return "Kasir (belum ada pembeli)"
		return "Layani %s di kasir" % c.name
	if t.begins_with("rak_"):
		var pid := t.substr(4)
		var n: String = store.PRODUCTS[pid].n
		if carry_pid == pid:
			return "Tata %s (%d di karton) · %d/%d" % [n, carry_units, shelf[pid], store.cap_of(pid)]
		return "Rak %s · %d/%d" % [n, shelf[pid], store.cap_of(pid)]
	return ""


# ------------------------------------------------------------------ kamera
func _update_camera(dt: float) -> void:
	var yaw := 0.6632
	var pitch := 0.6981
	var base := 13.5
	var aspect := 16.0 / 9.0
	if store.real and store.real_meta:
		yaw = store.real_meta.yaw
		pitch = store.real_meta.pitch
		base = store.real_meta.ortho
	var vp := get_viewport().get_visible_rect().size
	var va: float = vp.x / maxf(vp.y, 1.0)
	# lebar pandang: tidak boleh melebihi gambar render (lebar & tinggi)
	var w: float = min(base, base / aspect * va) / zoom
	cam.size = w
	var off := Vector3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch))
	var b := Basis.looking_at(-off, Vector3.UP)
	var home := Vector3(4.9, 0.6, -4.0)
	var want := home
	if started and player and zoom > 1.01:
		want = Vector3(body.position.x, 0.6, body.position.z)
	cam_center = cam_center.lerp(want, clamp(dt * 4.0, 0.0, 1.0))
	# batasi geser agar tetap di dalam gambar render
	var d := cam_center - home
	var hw: float = (base - w) / 2.0
	var hh: float = (base / aspect - w / va) / 2.0
	var dx: float = clamp(d.dot(b.x), -hw, hw)
	var dy: float = clamp(d.dot(b.y), -hh, hh)
	var c := home + b.x * dx + b.y * dy
	cam.global_transform = Transform3D(b, c + off * 30.0)


# ------------------------------------------------------------------ aksi
func _act() -> void:
	if not started or ui.modal_open() or target == "":
		return
	if target == "gudang":
		if carry_pid != "":
			_deposit_gudang()
		else:
			_open_gudang()
	elif target == "kasir":
		if _front_customer() != null and not counter_items.is_empty():
			_open_kasir()
		else:
			ui.toast("Belum ada pembeli di kasir.")
	elif target.begins_with("rak_"):
		_restock(target.substr(4))


func _open_gudang() -> void:
	if carry_pid != "":
		ui.toast("Tanganmu masih bawa karton %s." % store.PRODUCTS[carry_pid].n, "bad")
		return
	var bodyv := ui.open_modal("Gudang: ambil 1 karton")
	ui.add_text(bodyv, "Pilih barang yang raknya paling kosong. 1 karton = 12 pcs (ember/kotak: 4).", 15, Color("6b5a4a"))
	var grid := GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	bodyv.add_child(grid)
	for pid in shelf:
		var b := Button.new()
		b.icon = load(ICONS % pid)
		b.expand_icon = true
		b.icon_alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.text = "%s\nrak %d/%d · gdg %d" % [store.PRODUCTS[pid].n, shelf[pid], store.cap_of(pid), gudang[pid]]
		b.custom_minimum_size = Vector2(210, 64)
		b.add_theme_font_size_override("font_size", 13)
		b.add_theme_constant_override("icon_max_width", 48)
		if shelf[pid] <= store.cap_of(pid) / 4:
			b.add_theme_stylebox_override("normal", ui._sb(Color("dc2626"), 12))
		b.disabled = gudang[pid] <= 0
		b.pressed.connect(func():
			carry_pid = pid
			carry_units = min(4 if store.PRODUCTS[pid].has("glb") else 12, gudang[pid])
			gudang[pid] -= carry_units
			carry_box.visible = true
			_close_modal()
			ui.toast("Bawa karton %s (%d pcs). Cari raknya." % [store.PRODUCTS[pid].n, carry_units]))
		grid.add_child(b)
	ui.add_button(bodyv, "Tutup", _close_modal, true)


func _deposit_gudang() -> void:
	var pid := carry_pid
	var n := carry_units
	var bodyv := ui.open_modal("Gudang: titipkan karton")
	ui.add_text(bodyv, "Kamu membawa %d pcs %s. Titipkan lagi ke gudang?" % [n, store.PRODUCTS[pid].n], 16, Color("6b5a4a"))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	bodyv.add_child(row)
	ui.add_button(row, "Batal", _close_modal, true).size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ui.add_button(row, "Titipkan", func():
		gudang[pid] = gudang.get(pid, 0) + n
		carry_pid = ""
		carry_units = 0
		carry_box.visible = false
		_close_modal()
		ui.toast("Karton %s dititipkan ke gudang (%d pcs)." % [store.PRODUCTS[pid].n, n], "good")
	).size_flags_horizontal = Control.SIZE_EXPAND_FILL


func _restock(pid: String) -> void:
	if carry_pid == "":
		ui.toast("Rak %s: %d/%d. Ambil karton di gudang dulu." % [store.PRODUCTS[pid].n, shelf[pid], store.cap_of(pid)])
		hold_t = 0.6
		return
	if carry_pid != pid:
		ui.toast("Ini rak %s, kamu bawa %s. Cek label harganya!" % [store.PRODUCTS[pid].n, store.PRODUCTS[carry_pid].n], "bad")
		hold_t = 0.8
		return
	if shelf[pid] >= store.cap_of(pid):
		ui.toast("Rak %s sudah penuh. Sisa %d pcs balikin ke gudang nanti." % [store.PRODUCTS[pid].n, carry_units])
		hold_t = 0.8
		return
	shelf[pid] += 1
	carry_units -= 1
	store.set_stock(pid, shelf[pid])
	energy = max(0.0, energy - 0.15)
	hold_t = 0.14
	if player:
		player.pose = "Work"
		get_tree().create_timer(0.5).timeout.connect(func(): if player: player.pose = "Idle")
	if carry_units <= 0:
		carry_pid = ""
		carry_box.visible = false
		ui.toast("Karton kosong. Rak %s: %d/%d." % [store.PRODUCTS[pid].n, shelf[pid], store.cap_of(pid)], "good")


func _release_mouse() -> void:
	pass


func _close_modal() -> void:
	ui.close_modal()


func _open_kasir() -> void:
	## panel kasir: klik tiap barang untuk scan, layar POS di kanan
	var c = _front_customer()
	if c == null:
		return
	var bodyv := ui.open_modal("Kasir · %s" % c.name)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 14)
	bodyv.add_child(row)
	var grid := GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	row.add_child(grid)
	var pos_p := PanelContainer.new()
	pos_p.add_theme_stylebox_override("panel", ui._sb(Color("0b2a33"), 10, Color("134e4a"), 3, 12))
	pos_p.custom_minimum_size = Vector2(250, 220)
	row.add_child(pos_p)
	var pos_l := Label.new()
	pos_l.add_theme_color_override("font_color", Color("a7f3d0"))
	pos_l.add_theme_font_size_override("font_size", 14)
	pos_p.add_child(pos_l)
	var refresh := func():
		var lines := []
		for ln in pos_lines:
			lines.append(ln)
		pos_l.text = "AZAKA POS · %s\n\n%s\n\nTOTAL  Rp%s" % [pname, "\n".join(lines) if not lines.is_empty() else "scan barang...", _rb(pos_sum)]
	refresh.call()
	# tombol bayar dibuat SEBELUM loop: lambda GDScript menangkap nilai saat dibuat,
	# kalau dibuat sesudahnya pay_btn masih null -> tombol tak pernah aktif.
	var r2 := HBoxContainer.new()
	r2.add_theme_constant_override("separation", 8)
	ui.add_button(r2, "Nanti dulu", _close_modal, true).size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var pay_btn := ui.add_button(r2, "Terima pembayaran", func(): _payment())
	pay_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	pay_btn.disabled = _unscanned() > 0
	for it in counter_items:
		var b := Button.new()
		b.icon = load(ICONS % it.pid)
		b.expand_icon = true
		b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
		b.vertical_icon_alignment = VERTICAL_ALIGNMENT_TOP
		b.text = store.PRODUCTS[it.pid].n
		b.custom_minimum_size = Vector2(120, 120)
		b.add_theme_font_size_override("font_size", 12)
		b.add_theme_stylebox_override("normal", ui._sb(Color("f3ede3"), 12, Color("e5d9c6"), 2, 8))
		b.add_theme_color_override("font_color", Color("2b2118"))
		b.disabled = it.scanned
		b.pressed.connect(func():
			_scan(it)
			b.disabled = true
			b.text = "✓ " + store.PRODUCTS[it.pid].n
			refresh.call()
			if _unscanned() == 0:
				pay_btn.disabled = false)
		grid.add_child(b)
	ui.add_text(bodyv, "Klik tiap barang untuk scan (bip). Setelah semua masuk, terima pembayaran.", 14, Color("6b5a4a"))
	bodyv.add_child(r2)


# ------------------------------------------------------------------ HUD
func clock_min() -> int:
	return 480 + int(min(tsec / DAY_LEN, 1.0) * 540.0)


func _update_hud() -> void:
	var m := clock_min()
	ui.clock_l.text = "%02d:%02d" % [m / 60, m % 60]
	ui.date_l.text = "Sen, 7 Des · Hari %d" % day
	ui.job_l.text = "Staf Toko · " + pname
	ui.task_l.text = "%d transaksi · Rp%s" % [served, _rb(sales)]
	ui.money_l.text = "Rp" + _rb(money)
	ui.kpi_l.text = ("Selisih kas: -Rp%s · " % _rb(selisih) if selisih > 0 else "") + "Kas laci Rp%s · Antre: %d" % [_rb(_kas()), _queue_len()]
	ui.energy_bar.value = energy
	ui.hint_l.text = _hint()


func _kas() -> float:
	var s := 0.0
	for i in drawer.size():
		s += DENOM[i] * float(drawer[i])
	return s


func _kas_add(amount: float) -> void:
	## pecah uang masuk ke nominal terbesar yang ada
	var left := amount
	for i in DENOM.size():
		var v: float = DENOM[i]
		var n := int(left / v + 0.0001)
		if n > 0:
			drawer[i] += n
			left -= n * v


func _note_name(dn: float) -> String:
	return {100.0: "Jenderal Kopi", 50.0: "Ibu Warung", 20.0: "Pak Tani", 10.0: "Bu Nelayan",
		5.0: "Mas Ojek", 2.0: "Kang Bakso", 1.0: "Adik Kecil", 0.5: "Koin"}.get(dn, "RKB")


func _note_color(dn: float) -> String:
	return {100.0: "b91c1c", 50.0: "1d4ed8", 20.0: "15803d", 10.0: "6d28d9",
		5.0: "a16207", 2.0: "475569", 1.0: "0f766e", 0.5: "92400e"}.get(dn, "64748b")


func _rb(x: float) -> String:
	var neg := x < 0
	var s := str(int(round(abs(x) * 1000)))
	var out := ""
	while s.length() > 3:
		out = "." + s.substr(s.length() - 3) + out
		s = s.substr(0, s.length() - 3)
	return ("-" if neg else "") + s + out


func _hint() -> String:
	var c = _front_customer()
	if c != null:
		return "%s menunggu di kasir. Berdiri di belakang meja kasir lalu tekan aksi." % c.name
	if carry_pid != "":
		return "Bawa karton %s. Dekati raknya, tahan aksi untuk menata." % store.PRODUCTS[carry_pid].n
	for pid in shelf:
		if shelf[pid] <= store.cap_of(pid) / 4:
			return "Rak %s hampir kosong. Ambil karton di pintu GUDANG (belakang kanan)." % store.PRODUCTS[pid].n
	return "Toko lagi sepi. Cek rak atau tunggu pembeli di kasir."


# ------------------------------------------------------------------ kasir
func _unscanned() -> int:
	var n := 0
	for it in counter_items:
		if not it.scanned:
			n += 1
	return n


func _put_on_counter(c: Dictionary) -> void:
	var i := 0
	for pid in c.items:
		for q in c.items[pid]:
			var mi := MeshInstance3D.new()
			mi.mesh = store.meshes[pid]
			var p := store.counter_slot(i)
			mi.position = p + Vector3(0, 0.4, 0)
			mi.rotation.y = randf_range(-0.4, 0.4) + PI / 2
			if store.PRODUCTS[pid].has("glb"):
				mi.scale = Vector3.ONE * 0.8
			add_child(mi)
			var tw := create_tween()
			tw.tween_interval(i * 0.25)
			tw.tween_property(mi, "position", p, 0.25).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
			var it := {"node": mi, "pid": pid, "scanned": false}
			counter_items.append(it)
			i += 1


func _scan(it: Dictionary) -> void:
	if it.scanned:
		return
	it.scanned = true
	var price: float = store.PRODUCTS[it.pid].p
	pos_lines.append("%-18s %8s" % [store.PRODUCTS[it.pid].n.substr(0, 18), _rb(price)])
	pos_sum += price
	_pos_refresh()
	var n: MeshInstance3D = it.node
	var tw := create_tween()
	tw.tween_property(n, "position", store.COUNTER + Vector3(-0.15, 0.96, -0.82), 0.28).set_trans(Tween.TRANS_QUAD)
	ui.beep()



func _pos_refresh() -> void:
	var shown := pos_lines.slice(max(0, pos_lines.size() - 6))
	if not store.pos_screen:
		return
	store.pos_screen.text = "AZAKA POS · %s\n%s" % [pname, "\n".join(shown) if not shown.is_empty() else "Siap melayani"]
	store.pos_total.text = "TOTAL  Rp%s" % _rb(pos_sum)


func _payment() -> void:
	var c = _front_customer()
	if c == null:
		return
	_release_mouse()
	var total := pos_sum
	if c.pay == "qris":
		_pay_qris(c, total)
	else:
		_pay_cash(c, total)


func _pay_cash(c: Dictionary, total: float) -> void:
	var paid := total
	for step in [5.0, 10.0, 20.0, 50.0, 100.0]:
		if randf() < 0.55:
			paid = ceil(total / step) * step
			if paid > total or step == 100.0:
				break
	if paid < total:
		paid = ceil(total / 50.0) * 50.0
	if paid == total and randf() < 0.7:
		paid = ceil((total + 1) / 50.0) * 50.0
	var change := paid - total
	var given := [0.0]
	var bodyv := ui.open_modal("Pembayaran tunai · %s" % c.name)
	ui.add_text(bodyv, "Total belanja:  Rp%s\nUang dari pembeli:  Rp%s" % [_rb(total), _rb(paid)], 20)
	var kas_l := ui.add_text(bodyv, "Kas di laci: Rp%s  ·  uang RKB (simulasi)" % _rb(_kas()), 14, Color("6b5a4a"))
	var shown := ui.add_text(bodyv, "Kembalian disiapkan: Rp0", 22, Color("0f766e"))
	var grid := GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	bodyv.add_child(grid)
	var btns: Array = []
	var refresh := func():
		for i in DENOM.size():
			var dn: float = DENOM[i]
			var b: Button = btns[i]
			b.text = "Rp%s\n%s · ×%d" % [_rb(dn), _note_name(dn), drawer[i]]
			b.disabled = drawer[i] <= 0
		shown.text = "Kembalian disiapkan: Rp%s" % _rb(given[0])
		kas_l.text = "Kas di laci: Rp%s  ·  uang RKB (simulasi)" % _rb(_kas())
	for i in DENOM.size():
		var dn: float = DENOM[i]
		var col := Color(_note_color(dn))
		var b := Button.new()
		b.custom_minimum_size = Vector2(150, 72)
		b.add_theme_font_size_override("font_size", 15)
		b.add_theme_color_override("font_color", Color.WHITE)
		b.add_theme_stylebox_override("normal", ui._sb(col, 8, col.darkened(0.4), 2, 8))
		b.add_theme_stylebox_override("hover", ui._sb(col.lightened(0.1), 8, col.darkened(0.4), 2, 8))
		b.add_theme_stylebox_override("disabled", ui._sb(col.darkened(0.55), 8, col.darkened(0.6), 2, 8))
		var idx := i
		b.pressed.connect(func():
			if drawer[idx] <= 0:
				return
			drawer[idx] -= 1
			given[0] += dn
			refresh.call()
			ui.beep(0.5))
		btns.append(b)
		grid.add_child(b)
	refresh.call()
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	bodyv.add_child(row)
	ui.add_button(row, "Ulang hitung", func():
		_kas_add(given[0])
		given[0] = 0.0
		refresh.call(), true).size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ui.add_button(row, "Kasih kembalian", func():
		var diff: float = given[0] - change
		if diff < -0.01:
			ui.toast("%s: \"Mas, kembaliannya kurang Rp%s.\"" % [c.name, _rb(-diff)], "bad")
			return
		if diff > 0.01:
			selisih += diff
			ui.toast("Kelebihan kasih Rp%s. Selisih kas dipotong dari gajimu." % _rb(diff), "bad")
		_kas_add(paid)
		_finish_sale(c, total, diff <= 0.01)).size_flags_horizontal = Control.SIZE_EXPAND_FILL
	if change <= 0.0:
		shown.text = "Uang pas, tanpa kembalian."


func _pay_qris(c: Dictionary, total: float) -> void:
	var fake: bool = randf() < 0.22
	var bodyv := ui.open_modal("Pembayaran QRIS · %s" % c.name)
	ui.add_text(bodyv, "Total: Rp%s. Pembeli scan QRIS di meja, lalu menunjukkan layar HP-nya:" % _rb(total), 17)
	var phone := PanelContainer.new()
	phone.add_theme_stylebox_override("panel", ui._sb(Color("ecfdf5"), 14, Color("10b981"), 2, 14))
	bodyv.add_child(phone)
	var pl := ui.add_text(phone, "Pembayaran Berhasil\nRp%s ke AZAKA EXPRESS PKB\n%02d:%02d WIB" % [_rb(total), clock_min() / 60 - (1 if fake else 0), clock_min() % 60], 18, Color("065f46"))
	pl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var status := ui.add_text(bodyv, "Mesin EDC: menunggu notifikasi dana masuk...", 17, Color("6b5a4a"))
	var tw := create_tween()
	tw.tween_interval(1.6)
	tw.tween_callback(func():
		status.text = "Mesin EDC: belum ada dana masuk." if fake else "Mesin EDC: DANA MASUK Rp%s" % _rb(total)
		status.add_theme_color_override("font_color", Color("b91c1c") if fake else Color("15803d")))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	bodyv.add_child(row)
	var no := ui.add_button(row, "Tolak, minta bayar ulang", func():
		if fake:
			ui.toast("%s: \"Eh iya maaf, tadi salah kirim...\" Bayar tunai deh." % c.name, "good")
			c.pay = "cash"
			_pay_cash(c, total)
		else:
			ui.toast("%s kesal: \"Lho udah masuk kok, Mas!\" Cek EDC dulu sebelum nolak." % c.name, "bad")
			_finish_sale(c, total, false), true)
	no.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var yes := ui.add_button(row, "Konfirmasi lunas", func():
		if fake:
			selisih += total
			ui.toast("Bukti transfer palsu! Rp%s hilang, jadi selisih kas." % _rb(total), "bad")
		_finish_sale(c, total, not fake))
	yes.size_flags_horizontal = Control.SIZE_EXPAND_FILL


func _finish_sale(c: Dictionary, total: float, happy: bool) -> void:
	_close_modal()
	sales += total
	served += 1
	for it in counter_items:
		it.node.queue_free()
	counter_items.clear()
	pos_lines.clear()
	pos_sum = 0.0
	_pos_refresh()
	c.st = "pulang"
	c.actor.carrying = true
	for pid in c.items:
		_npc_carry(c.actor, pid)
		break
	c.actor.go(_route(c.actor.position, NODES["oL" if randf() < 0.5 else "oR"]))
	if happy:
		ui.toast("Terima kasih, %s! (+Rp%s)" % [c.name, _rb(total)], "good")
		if LOYAL.has(c.look):
			ui.toast("%s pelanggan setia. Dilayani cepat & pas, dia senang." % c.name)


# ------------------------------------------------------------------ pembeli NPC
func _spawn_customer() -> void:
	if pool.is_empty():
		return
	var a: Actor = pool.pop_at(randi() % pool.size())
	var look: String = a.get_meta("look")
	a.set_active(true)
	a.pose = "Idle"
	a.carrying = false
	_npc_carry_clear(a)
	a.speed = randf_range(0.95, 1.2)
	a.set_meta("lane", [-0.32, 0.0, 0.32][customers.size() % 3] + randf_range(-0.05, 0.05))
	var side := "oL" if randf() < 0.5 else "oR"
	a.position = NODES[side] + Vector3(0, 0, randf_range(-0.5, 0.5))
	var want := {}
	var keys := shelf.keys()
	keys.shuffle()
	for k in range(1 + randi() % 3):
		var pid: String = keys[k]
		want[pid] = 1 + (randi() % 2 if store.PRODUCTS[pid].p < 40 else 0)
	var c := {"actor": a, "want": want, "todo": want.keys(), "items": {}, "st": "jalan", "t": 0.0, "qi": 99,
		"look": look, "name": LOYAL.get(look, NAMES[randi() % NAMES.size()]), "pay": "qris" if randf() < 0.4 else "cash"}
	_next_shelf(c)
	customers.append(c)


func _next_shelf(c: Dictionary) -> void:
	if c.todo.is_empty():
		if c.items.is_empty():
			c.st = "pulang"
			c.actor.go(_route(c.actor.position, NODES["oR"]))
		else:
			c.st = "antre"
			c.qi = 99
		return
	var pid: String = c.todo.pop_front()
	c.cur = pid
	c.st = "jalan"
	var L: Dictionary = store.live[pid]
	var right := Basis(Vector3.UP, float(L.ry)) * Vector3(1, 0, 0)
	var tgt: Vector3 = (L.stand as Vector3) + right * float(c.actor.get_meta("lane", 0.0))
	c.actor.go(_route(c.actor.position, tgt))


func _front_customer():
	for c in customers:
		if c.st == "kasir":
			return c
	return null


func _queue_len() -> int:
	var n := 0
	for c in customers:
		if c.st == "antre" or c.st == "kasir":
			n += 1
	return n


func _update_customers(dt: float) -> void:
	spawn_t -= dt
	if spawn_t <= 0 and not pool.is_empty() and _queue_len() < 4:
		spawn_t = randf_range(14.0, 24.0)
		_spawn_customer()
	for c in customers.duplicate():
		var a: Actor = c.actor
		a.step_path(dt)
		# jangan saling tumpuk (biar nggak keliatan nembus)
		for o in customers:
			if o == c:
				continue
			var b: Actor = o.actor
			if not b.visible:
				continue
			var dd := Vector2(a.position.x - b.position.x, a.position.z - b.position.z)
			var dl := dd.length()
			if dl < 0.001:
				var ang := float(a.get_instance_id() % 628) / 100.0
				dd = Vector2(cos(ang), sin(ang))
				dl = 1.0
			if dl < 0.46:
				var push := dd / dl * (0.46 - dl) * 0.5
				a.position += Vector3(push.x, 0, push.y)
		var dp := Vector2(a.position.x - body.position.x, a.position.z - body.position.z)
		var dpl := dp.length()
		if dpl < 0.55 and dpl > 0.001:
			var pp := dp / dpl * (0.55 - dpl)
			a.position += Vector3(pp.x, 0, pp.y)
		c.t += dt
		match c.st:
			"jalan":
				if a.path.is_empty():
					c.st = "ambil"
					c.t = 0.0
					a.pose = "Work"
					var L: Dictionary = store.live[c.cur]
					a.face(L.pos - a.position, 1.0)
			"ambil":
				a.face(store.live[c.cur].pos - a.position, dt, 6.0)
				if c.t > 1.4:
					a.pose = "Idle"
					var pid: String = c.cur
					var q: int = min(c.want[pid], shelf[pid])
					if q > 0:
						shelf[pid] -= q
						store.set_stock(pid, shelf[pid])
						c.items[pid] = q
						a.carrying = true
						_npc_carry(a, pid)
					elif started:
						ui.toast("%s nggak nemu %s (rak kosong)." % [c.name, store.PRODUCTS[pid].n], "bad")
					_next_shelf(c)
			"kasir":
				if a.path.is_empty():
					a.face(Vector3(-1, 0, 0), dt, 6.0)
					if not started and c.t > 4.0:
						for it in counter_items:
							it.node.queue_free()
						counter_items.clear()
						c.st = "pulang"
						a.go(_route(a.position, NODES["oL"]))
			"pulang":
				if a.path.is_empty():
					a.set_active(false)
					pool.append(a)
					customers.erase(c)
					continue
		a.update_anim()
	# antrean kasir
	var qi := 0
	for c in customers:
		if c.st != "antre" and c.st != "kasir":
			continue
		var tgt: Vector3 = QUEUE[min(qi, QUEUE.size() - 1)]
		if c.qi != qi:
			c.qi = qi
			c.actor.go(_route(c.actor.position, tgt))
		if qi == 0 and c.st == "antre" and c.actor.path.is_empty():
			c.st = "kasir"
			c.t = 0.0
			c.actor.carrying = false
			_npc_carry_clear(c.actor)
			_put_on_counter(c)
		elif c.actor.path.is_empty():
			c.actor.face(Vector3(-1, 0, -0.3), dt * 3)
		qi += 1


# ------------------------------------------------------------------ rute NPC
func _aisle(p: Vector3) -> String:
	if p.z < -3.15 and p.z > -6.95:
		if p.x < 3.4:
			return "A"
		elif p.x > 4.6 and p.x < 6.2:
			return "B"
		elif p.x > 7.4:
			return "C"
	return ""


func _entries(p: Vector3) -> Array:
	var c := _aisle(p)
	if c != "":
		return ["f" + c, "b" + c]
	if p.z > 1.0:
		return ["mall", "oL", "oR"]
	if p.z > -0.2:
		return ["door"]
	var best := []
	var bd := 1e9
	for k in ["in", "fA", "fB", "fC", "bA", "bB", "bC"]:
		var d: float = (NODES[k] - p).length()
		if d < bd:
			bd = d
			best = [k]
	return best


func _route(a: Vector3, b: Vector3) -> Array:
	var ca := _aisle(a)
	if ca != "" and ca == _aisle(b):
		return [b]
	# area depan (antrean / dekat pintu) bebas halangan
	if a.z > -3.0 and a.z < -0.2 and b.z > -3.0 and b.z < -0.2:
		return [b]
	var adj := {}
	for e in EDGES:
		adj.get_or_add(e[0], []).append(e[1])
		adj.get_or_add(e[1], []).append(e[0])
	var dist := {}
	var prev := {}
	var todo := []
	for k in _entries(a):
		dist[k] = (NODES[k] - a).length()
		prev[k] = ""
		todo.append(k)
	while not todo.is_empty():
		var u = todo[0]
		for k in todo:
			if dist[k] < dist[u]:
				u = k
		todo.erase(u)
		for v in adj.get(u, []):
			var nd: float = dist[u] + (NODES[v] - NODES[u]).length()
			if not dist.has(v) or nd < dist[v]:
				dist[v] = nd
				prev[v] = u
				if not todo.has(v):
					todo.append(v)
	var ends := _entries(b)
	if b.z > -3.0 and b.z < -0.2:
		ends = ["in", "fB", "fA"]
	var best := ""
	var bd := 1e9
	for k in ends:
		if dist.has(k) and dist[k] + (NODES[k] - b).length() < bd:
			bd = dist[k] + (NODES[k] - b).length()
			best = k
	var pts := []
	var cur := best
	while cur != "":
		pts.push_front(NODES[cur])
		cur = prev.get(cur, "")
	pts.append(b)
	return pts

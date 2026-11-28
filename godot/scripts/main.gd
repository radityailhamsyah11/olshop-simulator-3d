extends Node3D
## Karier di Plaza — versi first-person. Hari pertama di AZAKA Express (toko kecil di dalam mal).
## Kerja sendirian: layani kasir (scan, uang kembalian, cek QRIS), isi rak dari gudang.

const SPEED := 2.4
const EYE := 1.62
const REACH := 2.4
const DAY_LEN := 420.0  # detik nyata untuk 08:00–17:00
const CHARS := "res://assets/characters/%s.glb"
const LOOKS := ["extra1", "extra2", "extra3", "extra4", "somad", "lina", "hendra", "bayu"]
const LOYAL := {"somad": "Pak Haji Somad", "lina": "Bu Lina", "hendra": "Koh Hendra", "bayu": "Mas Bayu"}
const NAMES := ["Rina", "Budi", "Sari", "Dimas", "Putri", "Joko", "Ayu", "Fajar", "Wulan", "Agus"]
const NODES := {
	"oL": Vector3(-5.5, 0, 3.0), "oR": Vector3(15.5, 0, 3.0), "mall": Vector3(7.9, 0, 2.2),
	"door": Vector3(7.9, 0, 0.5), "in": Vector3(7.9, 0, -1.3),
	"fA": Vector3(1.9, 0, -3.15), "fB": Vector3(5.4, 0, -3.15), "fC": Vector3(8.4, 0, -3.15),
	"bA": Vector3(1.9, 0, -6.95), "bB": Vector3(5.4, 0, -6.95), "bC": Vector3(8.4, 0, -6.95),
}
const EDGES := [["oL", "mall"], ["oR", "mall"], ["mall", "door"], ["door", "in"], ["in", "fC"], ["in", "fB"],
	["fA", "fB"], ["fB", "fC"], ["fA", "bA"], ["fB", "bB"], ["fC", "bC"], ["bA", "bB"], ["bB", "bC"]]
const QUEUE := [Vector3(3.5, 0, -1.75), Vector3(4.4, 0, -1.75), Vector3(5.3, 0, -1.6), Vector3(6.2, 0, -1.4), Vector3(6.9, 0, -0.9)]
const DENOM := [100, 50, 20, 10, 5, 2, 1, 0.5]   # ribuan rupiah

var store: Store
var ui: GameUI
var cam: Camera3D
var body: CharacterBody3D
var yaw := -PI / 2
var pitch := -0.12
var started := false
var tsec := 0.0
var day := 1
var money := 350.0     # uang pribadi (ribuan)
var selisih := 0.0     # selisih kas (dipotong dari gaji)
var energy := 100.0
var shelf := {}
var gudang := {}
var carry_pid := ""
var carry_units := 0
var carry_node: MeshInstance3D
var customers: Array = []
var pool: Array = []
var spawn_t := 3.0
var sales := 0.0
var served := 0
var pname := "Raka"
var target := ""          # hotspot yang sedang ditunjuk
var target_node: Node3D
var hold_t := 0.0
var counter_items: Array = []   # [{node, pid, scanned}]
var pos_lines: Array = []
var pos_sum := 0.0
var fps_l: Label
var shot_path := ""
var shot_t := 0.0
var touch := false
var bob := 0.0
var menu_t := 0.0
var auto := false


func _ready() -> void:
	store = Store.new()
	add_child(store)
	store.build()
	for pid in store.live:
		shelf[pid] = int(store.cap_of(pid) * randf_range(0.35, 0.7))
		gudang[pid] = 3 * store.cap_of(pid)
		store.set_stock(pid, shelf[pid])
	body = CharacterBody3D.new()
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.28
	cap.height = 1.7
	cs.shape = cap
	cs.position.y = 0.85
	body.add_child(cs)
	body.position = Vector3(1.65, 0, -1.75)
	add_child(body)
	cam = Camera3D.new()
	cam.fov = 70
	cam.near = 0.05
	cam.far = 80
	cam.position.y = EYE
	body.add_child(cam)
	carry_node = MeshInstance3D.new()
	carry_node.mesh = store.carton_mesh
	carry_node.material_override = store.pbr("Plaster001", 1.0, Color("c79a5f"), 0.9)
	carry_node.position = Vector3(0.0, -0.42, -0.55)
	carry_node.rotation = Vector3(0.12, 0.0, 0.0)
	carry_node.visible = false
	cam.add_child(carry_node)
	ui = GameUI.new()
	add_child(ui)
	ui.start_pressed.connect(_start)
	ui.action_pressed.connect(_act)
	ui.phone_pressed.connect(func(): ui.toast("HP: chat grup toko & tugas dari Bu Ratna menyusul di versi berikutnya"))
	touch = OS.has_feature("mobile") or OS.has_feature("web_android") or OS.has_feature("web_ios")
	for look in LOOKS:
		var a := Actor.new()
		add_child(a)
		a.setup(CHARS % look)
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
		if a.begins_with("--auto"):
			auto = true
			_start.call_deferred("Raka", "m")
		if a.begins_with("--at="):
			var v := a.substr(5).split(",")
			body.position = Vector3(float(v[0]), 0, float(v[1]))
			if v.size() > 2:
				yaw = deg_to_rad(float(v[2]))
			if v.size() > 3:
				pitch = deg_to_rad(float(v[3]))
	for i in 2:
		_spawn_customer()
	_pos_refresh()


func _start(name: String, gender: String) -> void:
	pname = name
	set_meta("gender", gender)
	started = true
	ui.show_game(touch)
	if not touch and not auto:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	ui.toast("Selamat datang, " + pname + "! Hari pertama di AZAKA Express.", "good")
	ui.toast("Hari ini kamu sendirian. Jaga kasir, isi rak dari gudang.")


# ------------------------------------------------------------------ loop
func _process(dt: float) -> void:
	if started:
		tsec += dt
		energy = max(0.0, energy - dt * 0.04)
		_look_touch()
		_aim()
		_update_hud()
		if hold_t > 0.0:
			hold_t -= dt
		if _action_held() and target.begins_with("rak_") and hold_t <= 0.0 and carry_pid != "":
			_act()
	else:
		menu_t += dt
		yaw = -PI / 2 + sin(menu_t * 0.15) * 0.6
	cam.rotation = Vector3(pitch, 0, 0)
	body.rotation.y = yaw
	_update_customers(dt)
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
		for it in counter_items:
			_scan(it)
		_st = 1
		_stt = 0.0
	elif _st == 1 and _stt > 1.0:
		var c = _front_customer()
		c.pay = "cash"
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
	var inp := Vector2.ZERO
	if started and not ui.modal_open():
		if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT): inp.x += 1
		if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT): inp.x -= 1
		if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN): inp.y += 1
		if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP): inp.y -= 1
		inp += ui.joy.vec
	inp = inp.limit_length(1.0)
	var dir := (body.global_basis * Vector3(inp.x, 0, inp.y))
	dir.y = 0
	var sp := SPEED * (0.85 if carry_pid != "" else 1.0) * (0.8 if energy < 15 else 1.0)
	body.velocity = Vector3(dir.x * sp, 0, dir.z * sp)
	body.move_and_slide()
	# jangan menembus pembeli
	for c in customers:
		var a: Actor = c.actor
		var d := Vector2(body.position.x - a.position.x, body.position.z - a.position.z)
		if d.length() < 0.55 and d.length() > 0.001:
			var push := d.normalized() * (0.55 - d.length())
			body.position += Vector3(push.x, 0, push.y)
	var moving := body.velocity.length() > 0.2
	bob += dt * (9.0 if moving else 0.0)
	cam.position.y = EYE + (sin(bob) * 0.025 if moving else 0.0)
	carry_node.position.y = -0.42 + (sin(bob * 0.5) * 0.012 if moving else 0.0)


func _unhandled_input(e: InputEvent) -> void:
	if not started:
		return
	if e is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		yaw -= e.relative.x * 0.0028
		pitch = clamp(pitch - e.relative.y * 0.0028, -1.35, 1.25)
	if ui.modal_open():
		return
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT and not touch:
		if Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
		else:
			_act()
	if e is InputEventKey and e.pressed and not e.echo:
		if e.physical_keycode == KEY_E or e.physical_keycode == KEY_SPACE or e.physical_keycode == KEY_ENTER:
			_act()
		if e.physical_keycode == KEY_ESCAPE:
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _action_held() -> bool:
	if ui.modal_open():
		return false
	return Input.is_physical_key_pressed(KEY_E) or (Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT) and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED) or ui.act_btn.button_pressed


func _look_touch() -> void:
	var d: Vector2 = ui.take_look()
	yaw -= d.x * 0.006
	pitch = clamp(pitch - d.y * 0.006, -1.35, 1.25)


func _aim() -> void:
	var from := cam.global_position
	var to := from - cam.global_basis.z * REACH
	var q := PhysicsRayQueryParameters3D.create(from, to, 2 | 1)
	q.collide_with_areas = false
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	var t := ""
	target_node = null
	if hit and hit.collider.has_meta("act"):
		t = hit.collider.get_meta("act")
		target_node = hit.collider
	if t != target:
		target = t
	ui.set_action(_label_for(target))


func _label_for(t: String) -> String:
	if t == "":
		return ""
	if t == "gudang":
		return "Ambil karton" if carry_pid == "" else "Tangan penuh (karton %s)" % store.PRODUCTS[carry_pid].n
	if t == "kasir":
		var c = _front_customer()
		if c == null:
			return "Kasir (belum ada pembeli)"
		if _unscanned() > 0:
			return "Scan barang di meja (%d lagi)" % _unscanned()
		return "Terima pembayaran"
	if t.begins_with("scan:"):
		var it = target_node.get_meta("item") if target_node else null
		return "Scan %s" % store.PRODUCTS[it.pid].n if it else ""
	if t.begins_with("rak_"):
		var pid := t.substr(4)
		var n: String = store.PRODUCTS[pid].n
		if carry_pid == pid:
			return "Taruh %s (%d di karton) · %d/%d" % [n, carry_units, shelf[pid], store.cap_of(pid)]
		return "Rak %s · %d/%d" % [n, shelf[pid], store.cap_of(pid)]
	return ""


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
	ui.kpi_l.text = ("Selisih kas: -Rp%s · " % _rb(selisih) if selisih > 0 else "") + "Antre: %d" % _queue_len()
	ui.energy_bar.value = energy
	ui.hint_l.text = _hint()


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
		if _unscanned() > 0:
			return "%s sudah di kasir. Tunjuk barang di meja lalu klik untuk scan." % c.name
		return "Semua barang ter-scan. Klik meja kasir untuk terima pembayaran."
	if carry_pid != "":
		return "Bawa karton %s. Cari raknya (lihat label harga), tahan klik untuk menata." % store.PRODUCTS[carry_pid].n
	for pid in shelf:
		if shelf[pid] <= store.cap_of(pid) / 4:
			return "Rak %s hampir kosong. Ambil karton di GUDANG (pintu belakang)." % store.PRODUCTS[pid].n
	return "Toko lagi sepi. Rapikan rak atau tunggu pembeli di kasir."


# ------------------------------------------------------------------ aksi
func _act() -> void:
	if not started or ui.modal_open() or target == "":
		return
	if target == "gudang":
		_open_gudang()
	elif target == "kasir":
		if _front_customer() != null and _unscanned() == 0 and not counter_items.is_empty():
			_payment()
	elif target.begins_with("scan:"):
		_scan(target_node.get_meta("item"))
	elif target.begins_with("rak_"):
		_restock(target.substr(4))


func _open_gudang() -> void:
	if carry_pid != "":
		ui.toast("Tanganmu masih bawa karton %s." % store.PRODUCTS[carry_pid].n, "bad")
		return
	_release_mouse()
	var bodyv := ui.open_modal("Gudang: ambil 1 karton")
	ui.add_text(bodyv, "Pilih barang yang raknya paling kosong. 1 karton = 12 pcs (ember/kotak: 4).", 15, Color("6b5a4a"))
	var grid := GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	bodyv.add_child(grid)
	for pid in shelf:
		var b := Button.new()
		b.text = "%s\nrak %d/%d · gudang %d" % [store.PRODUCTS[pid].n, shelf[pid], store.cap_of(pid), gudang[pid]]
		b.custom_minimum_size = Vector2(200, 62)
		b.add_theme_font_size_override("font_size", 14)
		if shelf[pid] <= store.cap_of(pid) / 4:
			b.add_theme_stylebox_override("normal", ui._sb(Color("dc2626"), 12))
		b.disabled = gudang[pid] <= 0
		b.pressed.connect(func():
			carry_pid = pid
			carry_units = min(4 if store.PRODUCTS[pid].has("glb") else 12, gudang[pid])
			gudang[pid] -= carry_units
			carry_node.visible = true
			_close_modal()
			ui.toast("Bawa karton %s (%d pcs). Cari raknya." % [store.PRODUCTS[pid].n, carry_units]))
		grid.add_child(b)
	ui.add_button(bodyv, "Tutup", _close_modal, true)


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
	hold_t = 0.16
	if carry_units <= 0:
		carry_pid = ""
		carry_node.visible = false
		ui.toast("Karton kosong. Rak %s: %d/%d." % [store.PRODUCTS[pid].n, shelf[pid], store.cap_of(pid)], "good")


func _release_mouse() -> void:
	if not touch:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _close_modal() -> void:
	ui.close_modal()
	if not touch and started:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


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
			var sb := StaticBody3D.new()
			sb.collision_layer = 2
			sb.collision_mask = 0
			sb.set_meta("act", "scan:%d" % i)
			sb.set_meta("item", it)
			var cs := CollisionShape3D.new()
			var sh := BoxShape3D.new()
			sh.size = Vector3(0.22, 0.25, 0.22)
			cs.shape = sh
			cs.position.y = 0.12
			sb.add_child(cs)
			mi.add_child(sb)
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
	for ch in n.get_children():
		ch.queue_free()
	var tw := create_tween()
	tw.tween_property(n, "position", store.COUNTER + Vector3(-0.15, 0.96, -0.82), 0.28).set_trans(Tween.TRANS_QUAD)
	ui.beep()
	if _unscanned() == 0:
		ui.toast("Total Rp%s. Klik meja kasir untuk terima pembayaran." % _rb(pos_sum))


func _pos_refresh() -> void:
	var shown := pos_lines.slice(max(0, pos_lines.size() - 6))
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
	ui.add_text(bodyv, "Ambil kembalian dari laci (hitung sendiri, jangan sampai selisih!):", 15, Color("6b5a4a"))
	var shown := ui.add_text(bodyv, "Kembalian disiapkan: Rp0", 22, Color("0f766e"))
	var grid := GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	bodyv.add_child(grid)
	for dn in DENOM:
		var b := Button.new()
		b.text = ("Rp%s" % _rb(dn)) + ("\nkoin" if dn < 1 else "")
		b.custom_minimum_size = Vector2(136, 54)
		b.add_theme_font_size_override("font_size", 16)
		var col := {100: "dc2626", 50: "2563eb", 20: "16a34a", 10: "7c3aed", 5: "a16207", 2: "64748b", 1: "0d9488"}.get(int(dn), "9ca3af")
		b.add_theme_stylebox_override("normal", ui._sb(Color(col), 10))
		b.pressed.connect(func():
			given[0] += dn
			shown.text = "Kembalian disiapkan: Rp%s" % _rb(given[0])
			ui.beep(0.5))
		grid.add_child(b)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	bodyv.add_child(row)
	var reset := ui.add_button(row, "Ulang hitung", func():
		given[0] = 0.0
		shown.text = "Kembalian disiapkan: Rp0", true)
	reset.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var ok := ui.add_button(row, "Kasih kembalian", func():
		var diff: float = given[0] - change
		if diff < -0.01:
			ui.toast("%s: \"Mas, kembaliannya kurang Rp%s.\"" % [c.name, _rb(-diff)], "bad")
			return
		if diff > 0.01:
			selisih += diff
			ui.toast("Kelebihan kasih Rp%s. Selisih kas dipotong dari gajimu." % _rb(diff), "bad")
		_finish_sale(c, total, diff <= 0.01))
	ok.size_flags_horizontal = Control.SIZE_EXPAND_FILL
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
	a.speed = randf_range(1.1, 1.4)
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
	c.actor.go(_route(c.actor.position, store.live[pid].stand))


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

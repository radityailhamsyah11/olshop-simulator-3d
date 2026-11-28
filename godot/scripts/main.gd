extends Node3D
## Karier di Plaza: irisan pertama (Godot). Toko AZAKA Express, pemain jalan, pembeli NPC,
## alur gudang → rak → kasir. Mini-game lengkap & KPI menyusul di atas ini.

const SPEED := 2.7
const PR := 0.3
const DAY_LEN := 300.0  # detik nyata untuk 08:00–17:00
const CHARS := "res://assets/characters/%s.glb"
const LOOKS := ["extra1", "extra2", "extra3", "extra4", "somad", "lina", "hendra", "bayu"]
const LOYAL := {"somad": "Pak Haji Somad", "lina": "Bu Lina", "hendra": "Koh Hendra", "bayu": "Mas Bayu"}
const NAMES := ["Rina", "Budi", "Sari", "Dimas", "Putri", "Joko", "Ayu", "Fajar", "Wulan", "Agus"]
const PROD := {
	"palu": ["Palu kambing", 45], "obeng": ["Set obeng 6in1", 39], "bor": ["Bor listrik 10mm", 289],
	"cat": ["Cat tembok 5kg", 135], "lem": ["Lem kayu 300g", 18], "kuas": ["Kuas cat 3\"", 15],
	"lampu": ["Lampu LED 12W", 29], "kabel": ["Stop kontak 4 lubang", 59], "baterai": ["Baterai AA isi 4", 25],
	"ember": ["Ember 15L", 32], "sapu": ["Sapu ijuk", 28], "wadah": ["Kotak penyimpanan 20L", 59],
}
const NODES := {
	"out": Vector3(12, 0, 8.5), "door": Vector3(12, 0, 1.2), "in": Vector3(12, 0, -1.6),
	"kq": Vector3(5.0, 0, -0.9),
	"fA": Vector3(5.6, 0, -3.1), "fB": Vector3(12, 0, -3.1), "fC": Vector3(20, 0, -3.1),
	"bA": Vector3(5.6, 0, -11.9), "bB": Vector3(12, 0, -11.9), "bC": Vector3(20, 0, -11.9),
	"gd": Vector3(5.5, 0, -12.2), "gdin": Vector3(5.0, 0, -13.6),
	"st": Vector3(18.9, 0, -12.2), "stin": Vector3(19.8, 0, -14.0),
}
const EDGES := [["out", "door"], ["door", "in"], ["in", "fB"], ["in", "kq"], ["kq", "fA"], ["fA", "fB"], ["fB", "fC"],
	["fA", "bA"], ["fB", "bB"], ["fC", "bC"], ["bA", "bB"], ["bB", "bC"], ["bA", "gd"], ["gd", "gdin"], ["bC", "st"], ["st", "stin"]]
const KASIR_STAND := Vector3(3.2, 0, -2.75)
const QUEUE := [Vector3(3.2, 0, -0.95), Vector3(4.5, 0, -0.75), Vector3(5.8, 0, -0.75), Vector3(7.1, 0, -0.75)]

var world: World
var ui: GameUI
var cam: Camera3D
var player: Actor
var cam_target := Vector3(12, 0, -4)
var started := false
var tsec := 0.0
var day := 1
var money := 350.0
var energy := 100.0
var shelf := {}
var gudang := {}
var carry_pid := ""
var carry_units := 0
var carry_box: MeshInstance3D
var customers: Array = []
var near := ""
var spawn_t := 4.0
var sales := 0.0
var served := 0
var pname := "Raka"
var tap_target = null
var stations := {}
var menu_t := 0.0
var pool: Array = []
var fps_l: Label
var shot_path := ""
var shot_t := 0.0


func _ready() -> void:
	world = World.new()
	add_child(world)
	world.build()
	for pid in PROD:
		shelf[pid] = 7 + randi() % 5
		gudang[pid] = 24
		world.set_stock(pid, shelf[pid])
	cam = Camera3D.new()
	cam.fov = 34
	cam.far = 400
	add_child(cam)
	ui = GameUI.new()
	add_child(ui)
	ui.start_pressed.connect(_start)
	ui.action_pressed.connect(_act)
	ui.phone_pressed.connect(func(): ui.toast("📱 HP: chat grup toko & tugas menyusul di versi berikutnya"))
	stations = {
		"gudang": {"p": Vector3(4.6, 0, -13.6), "r": 1.7, "l": "📦 Ambil karton di gudang"},
		"kasir": {"p": KASIR_STAND, "r": 1.2, "l": "🧾 Layani kasir"},
	}
	for pid in world.stand:
		stations["rak_" + pid] = {"p": world.stand[pid], "r": 1.25, "l": "🗄️ Isi rak " + PROD[pid][0]}
	# pool NPC: semua model pembeli di-load sekali di awal (biar nggak nge-freeze tiap pembeli datang)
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
		if a.begins_with("--auto"):
			_start.call_deferred("Raka", "f" if a == "--auto=f" else "m")
		if a.begins_with("--at="):
			var xy := a.substr(5).split(",")
			set_meta("at", Vector3(float(xy[0]), 0, float(xy[1])))
	for i in 3:
		_spawn_customer()


func _start(name: String, gender: String) -> void:
	pname = name
	player = Actor.new()
	add_child(player)
	player.setup(CHARS % ("player_m" if gender == "m" else "player_f"))
	player.position = get_meta("at") if has_meta("at") else Vector3(12, 0, -1.8)
	cam_target = player.position
	player.rotation.y = PI
	carry_box = MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(0.5, 0.32, 0.38)
	carry_box.mesh = bm
	carry_box.material_override = world.flat(Color("c69a62"), 0.85)
	carry_box.visible = false
	player.carry_node.add_child(carry_box)
	started = true
	ui.show_game()
	ui.toast("Selamat datang, " + pname + "! Hari pertama di AZAKA Express.", "good")
	ui.toast("Kamu sendirian hari ini: isi rak yang kosong, lalu jaga kasir.")


# ------------------------------------------------------------------ loop
func _process(dt: float) -> void:
	if started:
		tsec += dt
		energy = max(0.0, energy - dt * 0.05)
		_move_player(dt)
		_detect_near()
		_update_hud()
	else:
		menu_t += dt
	_update_customers(dt)
	_update_camera(dt)
	if shot_path != "":
		shot_t += dt
		if shot_t > 6.0:
			get_viewport().get_texture().get_image().save_png(shot_path)
			get_tree().quit()
			shot_path = ""
	if fps_l:
		fps_l.text = "%d fps" % Engine.get_frames_per_second()


func clock_min() -> int:
	return 480 + int(min(tsec / DAY_LEN, 1.0) * 540.0)


func _update_hud() -> void:
	var m := clock_min()
	ui.clock_l.text = "%02d:%02d" % [m / 60, m % 60]
	ui.date_l.text = "Sen, 7 Des · Hari %d" % day
	ui.job_l.text = "Staf Toko · " + pname
	ui.task_l.text = "%d transaksi · Rp%s" % [served, _rb(sales)]
	ui.money_l.text = "Rp" + _rb(money)
	var empty := 0
	for pid in shelf:
		if shelf[pid] == 0:
			empty += 1
	ui.kpi_l.text = "Rak kosong: %d · Antre kasir: %d" % [empty, _queue_len()]
	ui.energy_bar.value = energy
	ui.hint_l.text = ui.clean(_hint())


func _rb(x: float) -> String:
	var s := str(int(round(x * 1000)))
	var out := ""
	while s.length() > 3:
		out = "." + s.substr(s.length() - 3) + out
		s = s.substr(0, s.length() - 3)
	return s + out


func _hint() -> String:
	if _queue_len() > 0 and near != "kasir":
		return "🧾 Ada %d pembeli antre di kasir. Ke meja kasir (kiri depan)!" % _queue_len()
	if carry_pid != "":
		return "📦 Bawa karton %s. Ke rak %s lalu tekan aksi." % [PROD[carry_pid][0], PROD[carry_pid][0]]
	var low := ""
	for pid in shelf:
		if shelf[pid] <= 3:
			low = pid
			break
	if low != "":
		return "🗄️ Rak %s hampir habis. Ambil karton di GUDANG (kiri belakang)." % PROD[low][0]
	return "Toko lagi tenang. Cek rak keliling atau tunggu pembeli."


# ------------------------------------------------------------------ pemain
func _move_player(dt: float) -> void:
	var ix := 0.0
	var iy := 0.0
	if not ui.modal_open():
		if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT): ix += 1
		if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT): ix -= 1
		if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN): iy += 1
		if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP): iy -= 1
		ix += ui.joy.vec.x
		iy += ui.joy.vec.y
	var mv := Vector3.ZERO
	var inp := Vector2(ix, iy)
	if inp.length() > 0.12:
		inp = inp.limit_length(1.0)
		var yaw := 0.62
		mv = Vector3(cos(yaw) * inp.x + sin(yaw) * inp.y, 0, -sin(yaw) * inp.x + cos(yaw) * inp.y)
		tap_target = null
	elif tap_target != null:
		var d: Vector3 = tap_target - Vector3(player.position.x, 0, player.position.z)
		if d.length() > 0.15:
			mv = d.normalized() * min(1.0, d.length() / (SPEED * dt + 0.001))
		else:
			tap_target = null
	var sp := SPEED * (0.85 if carry_pid != "" else 1.0) * (0.8 if energy < 15 else 1.0)
	var old := player.position
	player.position += mv * sp * dt
	_collide(player)
	var moved := (player.position - old).length()
	if tap_target != null and mv.length() > 0 and moved < sp * dt * 0.15:
		tap_target = null
	player.moving = moved > sp * dt * 0.2
	if player.moving:
		player.face(player.position - old, dt, 12.0)
	player.carrying = carry_pid != ""
	player.update_anim(moved / max(dt, 0.001))
	world.set_inside(player.position.z < 0.4 and player.position.x > -0.5 and player.position.x < 24.5)


func _collide(a: Node3D) -> void:
	var p := a.position
	p.x = clamp(p.x, -28.0, 52.0)
	p.z = clamp(p.z, -15.6, 23.0)
	for b in world.solids:
		var cx: float = clamp(p.x, b[0], b[2])
		var cz: float = clamp(p.z, b[1], b[3])
		var dx := p.x - cx
		var dz := p.z - cz
		var d2 := dx * dx + dz * dz
		if d2 >= PR * PR:
			continue
		if d2 > 0.000001:
			var d := sqrt(d2)
			p.x = cx + dx / d * PR
			p.z = cz + dz / d * PR
		else:
			var o := [p.x - b[0], b[2] - p.x, p.z - b[1], b[3] - p.z]
			var m: float = o.min()
			if m == o[0]: p.x = b[0] - PR
			elif m == o[1]: p.x = b[2] + PR
			elif m == o[2]: p.z = b[1] - PR
			else: p.z = b[3] + PR
	a.position = p


func _unhandled_input(e: InputEvent) -> void:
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
		var from := cam.project_ray_origin(pos)
		var dir := cam.project_ray_normal(pos)
		if abs(dir.y) > 0.001:
			var t := -from.y / dir.y
			if t > 0:
				tap_target = from + dir * t
	if e is InputEventKey and e.pressed and not e.echo:
		if e.physical_keycode == KEY_E or e.physical_keycode == KEY_SPACE or e.physical_keycode == KEY_ENTER:
			_act()


func _detect_near() -> void:
	var best := ""
	var bd := 1e9
	for k in stations:
		var s: Dictionary = stations[k]
		var d: float = Vector2(player.position.x - s.p.x, player.position.z - s.p.z).length() / s.r
		if d < 1.0 and d < bd:
			bd = d
			best = k
	if best != near:
		near = best
		ui.set_action(stations[near].l if near != "" else "")


# ------------------------------------------------------------------ aksi
func _act() -> void:
	if not started or near == "" or ui.modal_open():
		return
	if near == "gudang":
		_open_gudang()
	elif near == "kasir":
		_serve_kasir()
	elif near.begins_with("rak_"):
		_restock(near.substr(4))


func _open_gudang() -> void:
	if carry_pid != "":
		ui.toast("Tanganmu masih bawa karton %s." % PROD[carry_pid][0], "bad")
		return
	var body := ui.open_modal("📦 Gudang: ambil 1 karton")
	ui.add_text(body, "Pilih barang yang raknya paling kosong. 1 karton = 6 pcs.", 15, Color("6b5a4a"))
	var grid := GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	body.add_child(grid)
	for pid in PROD:
		var b := Button.new()
		b.text = "%s\nrak %d · gudang %d" % [PROD[pid][0], shelf[pid], gudang[pid]]
		b.custom_minimum_size = Vector2(190, 62)
		b.add_theme_font_size_override("font_size", 14)
		if shelf[pid] <= 3:
			b.add_theme_stylebox_override("normal", ui._sb(Color("dc2626"), 12))
		b.disabled = gudang[pid] <= 0
		b.pressed.connect(func():
			carry_pid = pid
			carry_units = min(6, gudang[pid])
			gudang[pid] -= carry_units
			carry_box.visible = true
			ui.close_modal()
			ui.toast("📦 Bawa karton %s (%d pcs). Antar ke raknya." % [PROD[pid][0], carry_units]))
		grid.add_child(b)
	ui.add_button(body, "Tutup", ui.close_modal, true)


func _restock(pid: String) -> void:
	if carry_pid == "":
		ui.toast("Rak %s: %d/%d. Ambil karton di gudang dulu." % [PROD[pid][0], shelf[pid], World.CAP])
		return
	if carry_pid != pid:
		ui.toast("Ini rak %s, kamu bawa %s. Cek label raknya!" % [PROD[pid][0], PROD[carry_pid][0]], "bad")
		return
	var put: int = min(carry_units, World.CAP - shelf[pid])
	shelf[pid] += put
	carry_units -= put
	world.set_stock(pid, shelf[pid])
	player.pose = "Work"
	get_tree().create_timer(1.2).timeout.connect(func(): player.pose = "Idle")
	energy = max(0.0, energy - 2)
	if carry_units <= 0:
		carry_pid = ""
		carry_box.visible = false
	ui.toast("🗄️ Rak %s terisi %d pcs%s" % [PROD[pid][0], put, (" (sisa %d di karton)" % carry_units) if carry_units > 0 else ""], "good")


func _serve_kasir() -> void:
	var c = _front_customer()
	if c == null:
		ui.toast("Belum ada pembeli di kasir.")
		return
	var total: float = PROD[c.pid][1] * c.qty
	sales += total
	served += 1
	c.st = "pulang"
	c.actor.go(_route(c.actor.position, NODES["out"]))
	ui.toast("🧾 %s bayar %d× %s = Rp%s" % [c.name, c.qty, PROD[c.pid][0], _rb(total)], "good")
	if LOYAL.has(c.look):
		ui.toast("⭐ %s pelanggan setia. Makasih udah dilayani cepat!" % c.name)


# ------------------------------------------------------------------ pembeli NPC
func _spawn_customer() -> void:
	if pool.is_empty():
		return
	var a: Actor = pool.pop_at(randi() % pool.size())
	var look: String = a.get_meta("look")
	a.set_active(true)
	a.pose = "Idle"
	a.speed = randf_range(1.15, 1.45)
	a.position = Vector3(randf_range(4, 20), 0, 12.0)
	var pid: String = PROD.keys()[randi() % PROD.size()]
	var c := {"actor": a, "pid": pid, "qty": 1 + (randi() % 3 if PROD[pid][1] < 40 else 0), "st": "masuk", "t": 0.0,
		"look": look, "name": LOYAL.get(look, NAMES[randi() % NAMES.size()])}
	a.go(_route(a.position, world.stand[pid]))
	customers.append(c)


func _front_customer():
	for c in customers:
		if c.st == "antre" and c.qi == 0 and c.actor.path.is_empty():
			return c
	return null


func _queue_len() -> int:
	var n := 0
	for c in customers:
		if c.st == "antre":
			n += 1
	return n


func _update_customers(dt: float) -> void:
	spawn_t -= dt
	if spawn_t <= 0 and not pool.is_empty():
		spawn_t = randf_range(9.0, 16.0)
		_spawn_customer()
	var qi := 0
	for c in customers.duplicate():
		var a: Actor = c.actor
		a.step_path(dt)
		c.t += dt
		match c.st:
			"masuk":
				if a.path.is_empty():
					c.st = "ambil"
					c.t = 0.0
					a.pose = "Work"
					a.face(world.stand[c.pid] - a.position + Vector3((1 if world.stand[c.pid].x < 12 else -1) * 1.0, 0, 0), 1.0)
			"ambil":
				if c.t > 1.6:
					a.pose = "Idle"
					if shelf[c.pid] >= c.qty:
						shelf[c.pid] -= c.qty
						world.set_stock(c.pid, shelf[c.pid])
						c.st = "antre"
						c.qi = 99
					else:
						c.st = "pulang"
						if started:
							ui.toast("😞 %s nggak nemu %s (rak kosong)" % [c.name, PROD[c.pid][0]], "bad")
						a.go(_route(a.position, NODES["out"]))
			"antre":
				pass
			"pulang":
				if a.path.is_empty():
					a.set_active(false)
					pool.append(a)
					customers.erase(c)
					continue
		a.carrying = false
		a.update_anim()
	# susun antrean kasir
	for c in customers:
		if c.st == "antre":
			var target: Vector3 = QUEUE[min(qi, QUEUE.size() - 1)]
			if c.qi != qi:
				c.qi = qi
				c.actor.go(_route(c.actor.position, target))
			if c.actor.path.is_empty():
				c.actor.face(Vector3(0, 0, -1), dt * 3)
			qi += 1
			# tanpa pemain (menu), kasir otomatis
			if not started and c.qi == 0 and c.actor.path.is_empty():
				c.t += 0
				if randf() < dt * 0.4:
					c.st = "pulang"
					c.actor.go(_route(c.actor.position, NODES["out"]))


# ------------------------------------------------------------------ rute NPC (graf titik)
func _corridor(p: Vector3) -> String:
	if p.z < -3.3 and p.z > -11.7:
		if p.x < 7.4:
			return "A"
		elif p.x < 15.4:
			return "B"
		return "C"
	return ""


func _entries(p: Vector3) -> Array:
	var c := _corridor(p)
	if c != "":
		return ["f" + c, "b" + c]
	if p.z > 0.3:
		return ["door", "out"]
	if p.z < -12.4:
		return ["gdin"] if p.x < 8 else ["stin"]
	var best := "in"
	var bd := 1e9
	for k in ["in", "kq", "fA", "fB", "fC"]:
		var d: float = (NODES[k] - p).length()
		if d < bd:
			bd = d
			best = k
	return [best]


func _route(a: Vector3, b: Vector3) -> Array:
	var ca := _corridor(a)
	if ca != "" and ca == _corridor(b):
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
	var best := ""
	var bd := 1e9
	for k in _entries(b):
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


# ------------------------------------------------------------------ kamera
func _update_camera(dt: float) -> void:
	var yaw := 0.62
	var pitch := 0.86
	var dist := 14.0
	var vp := get_viewport().get_visible_rect().size
	if vp.x < vp.y:
		dist = 20.0
	if started:
		cam_target = cam_target.lerp(Vector3(player.position.x, 0.8, player.position.z - 0.5), clamp(dt * 6, 0, 1))
	else:
		var x := 12.0 + sin(menu_t * 0.08) * 8.0
		cam_target = cam_target.lerp(Vector3(x, 0.5, -5), clamp(dt * 1.5, 0, 1))
		yaw = 0.5
		pitch = 0.62
		dist = 26.0
	var off := Vector3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)) * dist
	cam.position = cam.position.lerp(cam_target + off, clamp(dt * 6, 0, 1)) if started else cam_target + off
	cam.look_at(cam_target, Vector3.UP)

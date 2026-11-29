class_name GameUI
extends CanvasLayer
## HUD, menu awal, joystick, tombol aksi, toast, dan jendela modal (mini-game).

signal start_pressed(name: String, gender: String)
signal action_pressed
signal phone_pressed
signal gfx_changed(g: String)

const ORANGE := Color("f97316")
const TEAL := Color("0f766e")
const CREAM := Color("fff8ef")
const INK := Color("2b2118")

var root: Control
var clock_l: Label
var date_l: Label
var job_l: Label
var task_l: Label
var money_l: Label
var kpi_l: Label
var energy_bar: ProgressBar
var hint_l: Label
var act_btn: Button
var phone_btn: Button
var toasts: VBoxContainer
var modal: PanelContainer
var modal_wrap: CenterContainer
var start_wrap: CenterContainer
var _emoji := RegEx.new()
var modal_title: Label
var modal_body: VBoxContainer
var start_panel: PanelContainer
var hud: Control
var joy: Joystick
var dim: ColorRect
var look: LookPad
var cross: Control
var prompt_l: Label
var _touch := false
var _beep: AudioStreamPlayer
var _gfx_btns := {}


func _ready() -> void:
	_emoji.compile("[\\x{2190}-\\x{2BFF}\\x{1F000}-\\x{1FFFF}\\x{FE0F}\\x{200D}\\x{2600}-\\x{27BF}]\\s?")
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	root.theme = _theme()
	_build_hud()
	_build_controls()
	_build_modal()
	_build_start()


# ------------------------------------------------------------------ tema
func _sb(bg: Color, radius := 14, border := Color(0, 0, 0, 0), bw := 0, pad := 10) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.set_corner_radius_all(radius)
	s.border_color = border
	s.set_border_width_all(bw)
	s.content_margin_left = pad
	s.content_margin_right = pad
	s.content_margin_top = pad * 0.6
	s.content_margin_bottom = pad * 0.6
	s.shadow_color = Color(0, 0, 0, 0.18)
	s.shadow_size = 4
	return s


func _theme() -> Theme:
	var t := Theme.new()
	t.default_font_size = 18
	t.set_color("font_color", "Label", INK)
	t.set_stylebox("panel", "PanelContainer", _sb(CREAM, 18, Color.WHITE, 2, 14))
	t.set_stylebox("normal", "Button", _sb(ORANGE, 12, Color("c2410c"), 0, 14))
	t.set_stylebox("hover", "Button", _sb(Color("fb923c"), 12, Color("c2410c"), 0, 14))
	t.set_stylebox("pressed", "Button", _sb(Color("c2410c"), 12, Color("c2410c"), 0, 14))
	t.set_stylebox("disabled", "Button", _sb(Color("e5d9c6"), 12, Color(0, 0, 0, 0), 0, 14))
	t.set_stylebox("focus", "Button", StyleBoxEmpty.new())
	t.set_color("font_color", "Button", Color.WHITE)
	t.set_color("font_hover_color", "Button", Color.WHITE)
	t.set_color("font_pressed_color", "Button", Color.WHITE)
	t.set_color("font_disabled_color", "Button", Color("8a7a68"))
	t.set_font_size("font_size", "Button", 18)
	t.set_stylebox("normal", "LineEdit", _sb(Color.WHITE, 10, Color("eadfce"), 2, 12))
	t.set_stylebox("focus", "LineEdit", _sb(Color.WHITE, 10, ORANGE, 2, 12))
	t.set_color("font_color", "LineEdit", INK)
	t.set_stylebox("background", "ProgressBar", _sb(Color(1, 1, 1, 0.25), 6, Color(0, 0, 0, 0), 0, 0))
	t.set_stylebox("fill", "ProgressBar", _sb(Color("22c55e"), 6, Color(0, 0, 0, 0), 0, 0))
	return t


func _chip(parent: Control) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", _sb(Color(0.13, 0.09, 0.06, 0.74), 14, Color(0, 0, 0, 0), 0, 12))
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(p)
	return p


func clean(t: String) -> String:
	return _emoji.sub(t, "", true).strip_edges() if _emoji.is_valid() else t


func _lbl(parent: Control, text := "", size := 18, col := Color.WHITE) -> Label:
	var l := Label.new()
	l.text = clean(text)
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(l)
	return l


# ------------------------------------------------------------------ HUD
func _build_hud() -> void:
	hud = Control.new()
	hud.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.visible = false
	root.add_child(hud)
	var left := HBoxContainer.new()
	left.position = Vector2(14, 12)
	left.add_theme_constant_override("separation", 8)
	hud.add_child(left)
	var c1 := _chip(left)
	var v1 := VBoxContainer.new()
	v1.add_theme_constant_override("separation", -4)
	c1.add_child(v1)
	clock_l = _lbl(v1, "08:00", 30)
	date_l = _lbl(v1, "", 13, Color("fde68a"))
	var c2 := _chip(left)
	var v2 := VBoxContainer.new()
	v2.add_theme_constant_override("separation", -2)
	c2.add_child(v2)
	job_l = _lbl(v2, "Staf Toko", 16)
	task_l = _lbl(v2, "0/6 tugas", 13, Color("fdba74"))
	var right := VBoxContainer.new()
	right.anchor_left = 1.0
	right.anchor_right = 1.0
	right.offset_left = -250
	right.offset_right = -14
	right.offset_top = 12
	right.custom_minimum_size = Vector2(236, 0)
	right.alignment = BoxContainer.ALIGNMENT_END
	hud.add_child(right)
	var c3 := _chip(right)
	var v3 := VBoxContainer.new()
	v3.add_theme_constant_override("separation", -2)
	c3.add_child(v3)
	money_l = _lbl(v3, "Rp0", 26, Color("4ade80"))
	money_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	kpi_l = _lbl(v3, "KPI hari ini –", 13, Color("e5e7eb"))
	kpi_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	energy_bar = ProgressBar.new()
	energy_bar.custom_minimum_size = Vector2(200, 10)
	energy_bar.show_percentage = false
	energy_bar.value = 100
	v3.add_child(energy_bar)
	var hc := _chip(hud)
	hc.anchor_left = 0.5
	hc.anchor_right = 0.5
	hc.offset_left = -300
	hc.offset_right = 300
	hc.offset_top = 92
	hc.custom_minimum_size = Vector2(600, 0)
	hc.add_theme_stylebox_override("panel", _sb(Color(1, 0.97, 0.93, 0.95), 14, ORANGE, 0, 12))
	hint_l = _lbl(hc, "", 16, INK)
	hint_l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hint_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toasts = VBoxContainer.new()
	toasts.anchor_left = 0.5
	toasts.anchor_right = 0.5
	toasts.anchor_top = 1.0
	toasts.anchor_bottom = 1.0
	toasts.offset_left = -260
	toasts.offset_right = 260
	toasts.offset_top = -300
	toasts.offset_bottom = -200
	toasts.custom_minimum_size = Vector2(520, 0)
	toasts.alignment = BoxContainer.ALIGNMENT_END
	toasts.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(toasts)


func _build_controls() -> void:
	look = LookPad.new()
	look.anchor_left = 0.4
	look.anchor_right = 1.0
	look.anchor_bottom = 1.0
	hud.add_child(look)
	hud.move_child(look, 0)
	cross = Control.new()
	cross.set_anchors_preset(Control.PRESET_CENTER)
	cross.mouse_filter = Control.MOUSE_FILTER_IGNORE
	cross.draw.connect(func():
		cross.draw_circle(Vector2.ZERO, 4.0, Color(0, 0, 0, 0.45))
		cross.draw_circle(Vector2.ZERO, 2.6, Color(1, 1, 1, 0.95)))
	hud.add_child(cross)
	prompt_l = Label.new()
	prompt_l.anchor_left = 0.5
	prompt_l.anchor_right = 0.5
	prompt_l.anchor_top = 1.0
	prompt_l.anchor_bottom = 1.0
	prompt_l.offset_left = -300
	prompt_l.offset_right = 300
	prompt_l.offset_top = -64
	prompt_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	prompt_l.add_theme_font_size_override("font_size", 18)
	prompt_l.add_theme_color_override("font_color", Color.WHITE)
	prompt_l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	prompt_l.add_theme_constant_override("outline_size", 6)
	prompt_l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(prompt_l)
	_beep = AudioStreamPlayer.new()
	var gen := AudioStreamWAV.new()
	var data := PackedByteArray()
	var rate := 22050
	for i in int(rate * 0.09):
		var v := sin(TAU * 2350.0 * i / rate) * 0.35 * (1.0 - float(i) / (rate * 0.09))
		data.append(int(clamp(v, -1.0, 1.0) * 127.0) & 0xff)
	gen.format = AudioStreamWAV.FORMAT_8_BITS
	gen.mix_rate = rate
	gen.data = data
	_beep.stream = gen
	_beep.volume_db = -8
	add_child(_beep)
	joy = Joystick.new()
	joy.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	joy.position = Vector2(24, -184)
	joy.size = Vector2(160, 160)
	hud.add_child(joy)
	act_btn = Button.new()
	act_btn.text = "Dekati sesuatu"
	act_btn.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	act_btn.position = Vector2(-300, -110)
	act_btn.custom_minimum_size = Vector2(280, 84)
	act_btn.add_theme_font_size_override("font_size", 20)
	act_btn.disabled = true
	act_btn.pressed.connect(func(): action_pressed.emit())
	hud.add_child(act_btn)
	phone_btn = Button.new()
	phone_btn.text = "HP"
	phone_btn.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	phone_btn.position = Vector2(-400, -104)
	phone_btn.custom_minimum_size = Vector2(80, 76)
	phone_btn.add_theme_font_size_override("font_size", 30)
	phone_btn.add_theme_stylebox_override("normal", _sb(Color("1f2937"), 38))
	phone_btn.pressed.connect(func(): phone_pressed.emit())
	hud.add_child(phone_btn)


func _build_modal() -> void:
	dim = ColorRect.new()
	dim.color = Color(0.08, 0.04, 0, 0.45)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.visible = false
	root.add_child(dim)
	modal_wrap = CenterContainer.new()
	modal_wrap.set_anchors_preset(Control.PRESET_FULL_RECT)
	modal_wrap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	modal_wrap.visible = false
	root.add_child(modal_wrap)
	modal = PanelContainer.new()
	modal.custom_minimum_size = Vector2(620, 200)
	modal_wrap.add_child(modal)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	modal.add_child(v)
	modal_title = _lbl(v, "", 24, INK)
	modal_body = VBoxContainer.new()
	modal_body.add_theme_constant_override("separation", 8)
	v.add_child(modal_body)


func _build_start() -> void:
	start_wrap = CenterContainer.new()
	start_wrap.set_anchors_preset(Control.PRESET_FULL_RECT)
	start_wrap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(start_wrap)
	start_panel = PanelContainer.new()
	start_panel.custom_minimum_size = Vector2(560, 0)
	start_wrap.add_child(start_panel)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	start_panel.add_child(v)
	_lbl(v, "Karier di Plaza", 40, INK)
	var sub := _lbl(v, "Hari pertama kerja di AZAKA Express, toko kecil di Plaza Kawan Baru. Jaga kasir, hitung kembalian, cek QRIS, isi rak dari gudang. Semuanya sendiri dulu.\n\nWASD / klik lantai jalan · E aksi · scroll zoom", 17, Color("6b5a4a"))
	sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_lbl(v, "Nama kamu", 16, Color("6b5a4a"))
	var name_e := LineEdit.new()
	name_e.placeholder_text = "contoh: Raka"
	name_e.text = "Raka"
	v.add_child(name_e)
	_lbl(v, "Penampilan", 16, Color("6b5a4a"))
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 10)
	v.add_child(h)
	var gender := ["m"]
	var bm := Button.new()
	bm.text = "Cowok"
	bm.toggle_mode = true
	bm.button_pressed = true
	bm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var bf := Button.new()
	bf.text = "Cewek"
	bf.toggle_mode = true
	bf.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var off := _sb(Color("e7ddd0"), 12)
	bf.add_theme_stylebox_override("normal", off)
	bf.add_theme_color_override("font_color", INK)
	bm.pressed.connect(func():
		gender[0] = "m"; bm.button_pressed = true; bf.button_pressed = false
		bm.remove_theme_stylebox_override("normal"); bm.remove_theme_color_override("font_color")
		bf.add_theme_stylebox_override("normal", off); bf.add_theme_color_override("font_color", INK))
	bf.pressed.connect(func():
		gender[0] = "f"; bf.button_pressed = true; bm.button_pressed = false
		bf.remove_theme_stylebox_override("normal"); bf.remove_theme_color_override("font_color")
		bm.add_theme_stylebox_override("normal", off); bm.add_theme_color_override("font_color", INK))
	h.add_child(bm)
	h.add_child(bf)
	_lbl(v, "Grafis", 16, Color("6b5a4a"))
	var hg := HBoxContainer.new()
	hg.add_theme_constant_override("separation", 10)
	v.add_child(hg)
	for g in [["real", "Real (render)"], ["diorama", "Diorama (ringan)"]]:
		var gb := Button.new()
		gb.text = g[1]
		gb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		gb.pressed.connect(func():
			set_gfx(g[0])
			gfx_changed.emit(g[0]))
		hg.add_child(gb)
		_gfx_btns[g[0]] = gb
	var go := Button.new()
	go.text = "Mulai kerja"
	go.custom_minimum_size = Vector2(0, 58)
	go.add_theme_font_size_override("font_size", 22)
	go.pressed.connect(func():
		var n := name_e.text.strip_edges()
		start_pressed.emit(n if n != "" else "Raka", gender[0]))
	v.add_child(go)
	var foot := _lbl(v, "Prototipe Godot · nama toko & brand fiktif · karakter MakeHuman (CC0)", 12, Color("8a7a68"))
	foot.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER


# ------------------------------------------------------------------ API
func set_gfx(g: String) -> void:
	for k in _gfx_btns:
		var b: Button = _gfx_btns[k]
		if k == g:
			b.remove_theme_stylebox_override("normal")
			b.remove_theme_color_override("font_color")
		else:
			b.add_theme_stylebox_override("normal", _sb(Color("e7ddd0"), 12))
			b.add_theme_color_override("font_color", INK)


func show_game(touch := false) -> void:
	start_wrap.visible = false
	hud.visible = true
	_touch = touch
	joy.visible = touch
	look.visible = false
	cross.visible = false
	act_btn.visible = touch


func take_look() -> Vector2:
	var d := look.delta
	look.delta = Vector2.ZERO
	return d


func beep(pitch := 1.0) -> void:
	_beep.pitch_scale = pitch
	_beep.play()


func toast(text: String, kind := "") -> void:
	var p := PanelContainer.new()
	var col := Color("2b2118") if kind == "" else (Color("16a34a") if kind == "good" else Color("dc2626"))
	p.add_theme_stylebox_override("panel", _sb(Color(col, 0.94), 18, Color(0, 0, 0, 0), 0, 14))
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var l := _lbl(p, text, 16, Color.WHITE)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	toasts.add_child(p)
	while toasts.get_child_count() > 3:
		toasts.get_child(0).queue_free()
		toasts.remove_child(toasts.get_child(0))
	var tw := create_tween()
	tw.tween_interval(2.6)
	tw.tween_property(p, "modulate:a", 0.0, 0.3)
	tw.tween_callback(p.queue_free)


func set_action(text: String) -> void:
	act_btn.disabled = text == ""
	act_btn.text = clean(text) if text != "" else "Tunjuk sesuatu"
	if prompt_l:
		prompt_l.text = "" if text == "" else (("[E / Spasi]  " if not _touch else "") + clean(text))


func open_modal(title: String) -> VBoxContainer:
	for c in modal_body.get_children():
		c.queue_free()
	modal_title.text = clean(title)
	modal_wrap.visible = true
	dim.visible = true
	return modal_body


func close_modal() -> void:
	modal_wrap.visible = false
	dim.visible = false


func modal_open() -> bool:
	return modal_wrap.visible


func add_text(parent: Control, text: String, size := 17, col := INK) -> Label:
	var l := _lbl(parent, text, size, col)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size = Vector2(560, 0)
	return l


func add_button(parent: Control, text: String, cb: Callable, ghost := false) -> Button:
	var b := Button.new()
	b.text = clean(text)
	b.custom_minimum_size = Vector2(0, 50)
	if ghost:
		b.add_theme_stylebox_override("normal", _sb(Color("efe6d8"), 12))
		b.add_theme_color_override("font_color", INK)
	b.pressed.connect(cb)
	parent.add_child(b)
	return b


# ------------------------------------------------------------------ geser layar untuk melihat (HP)
class LookPad extends Control:
	var delta := Vector2.ZERO
	var _idx := -1

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_PASS

	func _gui_input(e: InputEvent) -> void:
		if e is InputEventScreenTouch:
			_idx = e.index if e.pressed else -1
		elif e is InputEventScreenDrag and e.index == _idx:
			delta += e.relative


# ------------------------------------------------------------------ joystick sentuh
class Joystick extends Control:
	var vec := Vector2.ZERO
	var _active := -2

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_STOP

	func _draw() -> void:
		var c := size / 2
		draw_circle(c, size.x / 2, Color(1, 1, 1, 0.18))
		draw_arc(c, size.x / 2 - 2, 0, TAU, 48, Color(1, 1, 1, 0.5), 3.0)
		draw_circle(c + vec * (size.x / 2 - 30), 30, Color(1, 1, 1, 0.85))

	func _gui_input(e: InputEvent) -> void:
		if e is InputEventScreenTouch or e is InputEventMouseButton:
			if e.pressed:
				_active = 1
				_aim(e.position)
			else:
				_active = -2
				vec = Vector2.ZERO
				queue_redraw()
			accept_event()
		elif (e is InputEventScreenDrag or e is InputEventMouseMotion) and _active != -2:
			_aim(e.position)
			accept_event()

	func _aim(p: Vector2) -> void:
		var c := size / 2
		var d := (p - c) / (size.x / 2 - 30)
		vec = d.limit_length(1.0)
		queue_redraw()

class_name Actor
extends Node3D
## Karakter (pemain / NPC): model GLB MPFB + AnimationPlayer + jalan mengikuti titik.
## Model MPFB menghadap +Z di Godot.

const ANIMS := ["Idle", "Walk", "Carry", "Talk", "Work", "Sit"]

var model: Node3D
var anim: AnimationPlayer
var speed := 2.6
var path: Array[Vector3] = []
var moving := false
var pose := "Idle"
var carrying := false
var face_target := INF
var carry_node: Node3D
var base_y := 0.0
var cur_speed := 0.0
var bob_t := 0.0


const TARGET_H := 1.72   # tinggi badan (meter) supaya proporsional dengan toko

func setup(glb_path: String) -> void:
	var packed: PackedScene = load(glb_path)
	model = packed.instantiate()
	add_child(model)
	anim = _find_anim(model)
	if anim:
		for a in ANIMS:
			if anim.has_animation(a):
				anim.get_animation(a).loop_mode = Animation.LOOP_LINEAR if a != "Sit" else Animation.LOOP_NONE
		play("Idle")
	_ground_and_polish()
	carry_node = Node3D.new()
	carry_node.position = Vector3(0, 0.98, 0.52)
	add_child(carry_node)


func _ground_and_polish() -> void:
	## Taruh telapak kaki tepat di y=0, samakan tinggi badan, dan matte-kan bahan
	## supaya tidak terlihat seperti boneka plastik.
	var mn := INF
	var mx := -INF
	for mi in model.find_children("*", "MeshInstance3D", true, false):
		var m := mi as MeshInstance3D
		var aabb := m.get_aabb()
		var xf: Transform3D = model.global_transform.affine_inverse() * m.global_transform
		for i in 8:
			var p := aabb.get_endpoint(i)
			var y := (xf * p).y
			mn = minf(mn, y)
			mx = maxf(mx, y)
		for s in m.mesh.get_surface_count():
			var mat := m.get_active_material(s)
			if mat is StandardMaterial3D:
				var sm := mat as StandardMaterial3D
				sm.roughness = clampf(sm.roughness + 0.25, 0.0, 1.0)
				sm.metallic = 0.0
	if mx > mn and is_finite(mn):
		var h := mx - mn
		var k := clampf(TARGET_H / h, 0.85, 1.15)
		model.scale = Vector3.ONE * k
		base_y = -mn * k
		model.position.y = base_y


func _find_anim(n: Node) -> AnimationPlayer:
	if n is AnimationPlayer:
		return n
	for c in n.get_children():
		var r := _find_anim(c)
		if r:
			return r
	return null


func play(name: String, blend := 0.22) -> void:
	if not anim or not anim.has_animation(name):
		return
	if anim.current_animation == name:
		return
	anim.play(name, blend)


func go(points: Array) -> void:
	path.clear()
	for p in points:
		path.append(Vector3(p.x, 0.0, p.z))


func face(dir: Vector3, dt: float, rate := 10.0) -> void:
	if dir.length_squared() < 0.0001:
		return
	var a := atan2(dir.x, dir.z)
	rotation.y = lerp_angle(rotation.y, a, clamp(dt * rate, 0.0, 1.0))


func step_path(dt: float) -> bool:
	## jalan ke titik berikutnya. return true kalau masih jalan.
	if path.is_empty():
		moving = false
		cur_speed = move_toward(cur_speed, 0.0, 9.0 * dt)
		_bob(0.0, dt)
		return false
	var tgt: Vector3 = path[0]
	var d := tgt - Vector3(position.x, 0, position.z)
	var dist := d.length()
	if dist < 0.08:
		path.pop_front()
		return not path.is_empty()
	# akselerasi/deselerasi halus: hindari gerak "robot" yang langsung ngebut/berhenti
	var want := speed
	if path.size() == 1:
		want = minf(speed, maxf(dist * 2.0, 0.22))  # pelan mendekati tujuan
	cur_speed = move_toward(cur_speed, want, 3.2 * dt)
	var stepv: float = min(dist, cur_speed * dt)
	position += d / dist * stepv
	face(d, dt, 7.0)
	moving = true
	_bob(1.0, dt)
	return true


func _bob(amount: float, dt: float) -> void:
	if amount > 0.0:
		bob_t += dt * clampf(cur_speed / 1.6, 0.5, 1.8)
	var y := base_y + sin(bob_t * 7.5) * 0.012 * amount
	model.position.y = lerpf(model.position.y, y, clampf(dt * 12.0, 0.0, 1.0))


const WALK_REF := 1.06  # kecepatan (m/s) saat animasi Walk 1x (diukur dari stride GLB)

func update_anim(spd := -1.0) -> void:
	if not anim:
		return
	if pose == "Sit" or pose == "Work" or pose == "Talk":
		anim.speed_scale = 1.0
		play(pose)
	elif moving:
		var v := cur_speed if spd < 0 else spd
		anim.speed_scale = clamp(v / WALK_REF, 0.7, 1.45)
		play("Carry" if carrying else "Walk")
	else:
		anim.speed_scale = 1.0
		play("Carry" if carrying else "Idle")


func set_active(on: bool) -> void:
	visible = on
	process_mode = Node.PROCESS_MODE_INHERIT if on else Node.PROCESS_MODE_DISABLED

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
	carry_node = Node3D.new()
	carry_node.position = Vector3(0, 1.05, 0.42)
	add_child(carry_node)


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
		return false
	var tgt: Vector3 = path[0]
	var d := tgt - Vector3(position.x, 0, position.z)
	var dist := d.length()
	if dist < 0.08:
		path.pop_front()
		return not path.is_empty()
	var stepv: float = min(dist, speed * dt)
	position += d / dist * stepv
	face(d, dt)
	moving = true
	return true


const WALK_REF := 1.25  # kecepatan (m/s) yang pas dengan 1 siklus animasi jalan

func update_anim(cur_speed := -1.0) -> void:
	if not anim:
		return
	if pose == "Sit" or pose == "Work" or pose == "Talk":
		anim.speed_scale = 1.0
		play(pose)
	elif moving:
		var v := speed if cur_speed < 0 else cur_speed
		anim.speed_scale = clamp(v / WALK_REF, 0.6, 2.4)
		play("Carry" if carrying else "Walk")
	else:
		anim.speed_scale = 1.0
		play("Carry" if carrying else "Idle")


func set_active(on: bool) -> void:
	visible = on
	process_mode = Node.PROCESS_MODE_INHERIT if on else Node.PROCESS_MODE_DISABLED

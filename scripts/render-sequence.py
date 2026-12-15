"""
Offline render of the TLV assembly (RFC-002.2, Strategy C).

Input: the animated GLB exported from the real-time scene (/preview/assembly-3d/estudio →
window.__tlvStudio.exportGlb) plus look.json (per-frame lighting mix and field of view).
Engine: Blender 5.3 as a Python module (`pip install bpy`), Cycles on CPU with OpenImageDenoise.

Usage:
  bpy-venv/bin/python scripts/render-sequence.py --glb assembly.glb --look look.json \
      --out frames/desktop --width 1280 --height 720 --samples 48 [--frames 0,8,16] [--every 1]
"""
import argparse, json, math, os, sys, time

import bpy  # noqa: E402  (must be imported before addon_utils)
import addon_utils  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--glb", required=True)
ap.add_argument("--look", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--width", type=int, default=1280)
ap.add_argument("--height", type=int, default=720)
ap.add_argument("--samples", type=int, default=48)
ap.add_argument("--frames", default="")
ap.add_argument("--every", type=int, default=1)
ap.add_argument("--fit", type=float, default=1.0, help="camera distance multiplier (portrait framing)")
ap.add_argument("--shift", type=float, default=0.0, help="horizontal lens shift; negative places the machine right of centre")
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:])

bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable("cycles", default_set=True)
scene = bpy.context.scene
look = json.load(open(args.look))
scene.render.fps = 16

bpy.ops.import_scene.gltf(filepath=args.glb)
cam_obj = next(o for o in scene.objects if o.type == "CAMERA")
scene.camera = cam_obj
cam = cam_obj.data
cam.sensor_fit = "VERTICAL"
cam.shift_x = args.shift
cam.clip_start, cam.clip_end = 0.1, 200

# Frame range from the imported action
starts, ends = [], []
for o in scene.objects:
    ad = o.animation_data
    if ad and ad.action:
        fr = ad.action.frame_range
        starts.append(fr[0]); ends.append(fr[1])
first, last = int(min(starts)), int(max(ends))
print("frames", first, last, "look", len(look))

# Per-frame field of view (radians, vertical).
for entry in look:
    f = first + entry["frame"]
    cam.lens = (cam.sensor_height / 2) / math.tan(math.radians(entry["fov"]) / 2)
    cam.keyframe_insert("lens", frame=f)

# Portrait framing: scale the camera path around the scene centre.
if args.fit != 1.0:
    cam_obj.scale = (1, 1, 1)
    parent = bpy.data.objects.new("fit-rig", None)
    scene.collection.objects.link(parent)
    parent.location = (-0.3, 0, 1.5)  # Blender Z-up target
    cam_obj.parent = parent
    cam_obj.matrix_parent_inverse = parent.matrix_world.inverted()
    parent.scale = (args.fit, args.fit, args.fit)

# Material fixes for path tracing: real transmissive glass; paint keeps its clearcoat from glTF.
for m in bpy.data.materials:
    if m.name.startswith("tlv-glass") and m.use_nodes:
        p = m.node_tree.nodes.get("Principled BSDF")
        if p:
            p.inputs["Base Color"].default_value = (0.05, 0.07, 0.08, 1)
            p.inputs["Roughness"].default_value = 0.03
            p.inputs["Transmission Weight"].default_value = 1.0
            p.inputs["Alpha"].default_value = 1.0
            p.inputs["IOR"].default_value = 1.5
    if m.name.startswith("tlv-paint") and m.use_nodes:
        p = m.node_tree.nodes.get("Principled BSDF")
        if p:
            p.inputs["Base Color"].default_value = (0.86, 0.48, 0.0, 1)
            p.inputs["Coat Roughness"].default_value = 0.3

# Studio: dark world, glossy dark floor, softbox key, cool and warm rims.
world = bpy.data.worlds.new("studio")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs[1].default_value = 0.25

floor_mat = bpy.data.materials.new("studio-floor")
floor_mat.use_nodes = True
bsdf = floor_mat.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.008, 0.009, 0.011, 1)
bsdf.inputs["Roughness"].default_value = 0.42
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
bpy.context.object.data.materials.append(floor_mat)

def area(name, loc, rot, size, color, energy):
    d = bpy.data.lights.new(name, "AREA")
    d.shape = "RECTANGLE"; d.size = size[0]; d.size_y = size[1]
    d.color = color; d.energy = energy
    o = bpy.data.objects.new(name, d); scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = rot
    return d

key = area("key", (3, -5, 11), (math.radians(25), math.radians(15), 0), (5, 3), (1.0, 0.95, 0.88), 1700)
rim_cool = area("rim-cool", (-8, 6, 4.5), (math.radians(70), 0, math.radians(-125)), (3, 5), (0.62, 0.77, 1.0), 2200)
rim_warm = area("rim-warm", (7, 8, 3), (math.radians(75), 0, math.radians(140)), (3, 4), (1.0, 0.8, 0.5), 1400)

for entry in look:
    f = first + entry["frame"]
    b = entry["blueprint"]
    key.energy = 1700 * entry["key"]; key.keyframe_insert("energy", frame=f)
    rim_cool.energy = 2200 * entry["rim"] * (1 + 0.5 * b); rim_cool.keyframe_insert("energy", frame=f)
    rim_warm.energy = 1400 * entry["rim"] * entry["warmth"]; rim_warm.keyframe_insert("energy", frame=f)
    c = (0.004 + 0.004 * b, 0.005 + 0.012 * b, 0.007 + 0.025 * b, 1)
    bg.inputs[0].default_value = c; bg.inputs[0].keyframe_insert("default_value", frame=f)

# Render settings
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = args.samples
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.cycles.transparent_max_bounces = 6
scene.render.resolution_x, scene.render.resolution_y = args.width, args.height
scene.render.resolution_percentage = 100
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Punchy"
except TypeError:
    pass
scene.render.image_settings.file_format = "PNG"
os.makedirs(args.out, exist_ok=True)

frames = [int(x) for x in args.frames.split(",") if x] or list(range(0, last - first + 1, args.every))
for i in frames:
    scene.frame_set(first + i)
    scene.render.filepath = os.path.join(args.out, f"frame-{i:04d}.png")
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"rendered {i} in {time.time() - t:.1f}s", flush=True)

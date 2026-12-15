"""
TLV offline render pipeline (RFC-002.2, made configurable in RFC-002.3).

Renders the assembly choreography with Blender/Cycles from:
  * an animated GLB exported by /preview/assembly-3d/estudio (window.__tlvStudio.exportGlb), or
  * a .blend whose objects follow the naming/pivot contract in docs/design/production-3d-asset-brief.md
plus look.json (per-frame field of view, lighting mix and explosion spread).

Outputs WebP frames, optional posters and a manifest.json (frames, sizes, bytes, settings).

Examples:
  bpy-venv/bin/python scripts/render-sequence.py --model assembly.glb --look look.json --variant desktop --out out/desktop
  bpy-venv/bin/python scripts/render-sequence.py --model assembly.glb --look look.json --variant mobile --keyframes --samples 16 --out out/check
"""
import argparse, hashlib, json, math, os, sys, time

import bpy  # noqa: E402  (bpy must be imported before addon_utils)
import addon_utils  # noqa: E402

VARIANTS = {
    # width, height, frames, horizontal lens shift, base camera distance factor, extra distance per unit of spread
    "desktop": dict(width=1280, height=720, frames=49, shift=-0.0, fit=1.0, fit_spread=0.18),
    "mobile": dict(width=720, height=900, frames=25, shift=0.0, fit=1.3, fit_spread=0.42),
}
LIGHTING = {
    # key / cool rim / warm rim energies (W), world strength
    "studio": dict(key=1500, rim_cool=2000, rim_warm=1300, world=0.25),
    "dramatic": dict(key=1100, rim_cool=2600, rim_warm=1700, world=0.15),
}
KEY_TIMES = [0.4, 2.1, 3.3, 4.7, 6.0]  # one frame per scene, for quick validation

ap = argparse.ArgumentParser()
ap.add_argument("--model", required=True, help=".glb (animated export) or .blend (production model)")
ap.add_argument("--choreography", help="animated GLB with camera and part transforms (required with a .blend model)")
ap.add_argument("--look", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--variant", choices=sorted(VARIANTS), default="desktop")
ap.add_argument("--lighting", choices=sorted(LIGHTING), default="studio")
ap.add_argument("--frames", type=int, help="override frame count (evenly sampled over the timeline)")
ap.add_argument("--width", type=int)
ap.add_argument("--height", type=int)
ap.add_argument("--shift", type=float, help="horizontal lens shift")
ap.add_argument("--samples", type=int, default=32)
ap.add_argument("--quality", type=int, default=72, help="WebP quality 0-100")
ap.add_argument("--keyframes", action="store_true", help="render only one frame per scene (validation)")
ap.add_argument("--posters", action="store_true", help="also write poster.webp (first) and final.webp (last)")
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:])

cfg = dict(VARIANTS[args.variant])
for k in ("frames", "width", "height", "shift"):
    if getattr(args, k) is not None:
        cfg[k] = getattr(args, k)
light = LIGHTING[args.lighting]
look = json.load(open(args.look))
source_frames = len(look)
TIMELINE_END = 6.0

bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable("cycles", default_set=True)
scene = bpy.context.scene
scene.render.fps = 16

PART_IDS = ["chassis", "rearWheelLeft", "rearWheelRight", "frontWheelLeft", "frontWheelRight", "stabilizers",
            "engineHousing", "cab", "loaderArms", "loaderBucket", "backhoeBoom", "backhoeStick", "backhoeBucket"]

if args.model.endswith(".blend"):
    # Production model: take camera + animated part transforms from the choreography GLB and
    # re-parent each named group of the .blend to its animated node (naming contract, asset brief §4).
    if not args.choreography:
        sys.exit("--choreography is required with a .blend model")
    bpy.ops.import_scene.gltf(filepath=args.choreography)
    drivers = {o.name: o for o in scene.objects if o.name in PART_IDS}
    for node in drivers.values():  # drop the procedural geometry, keep the animated nodes
        for child in list(node.children_recursive):
            bpy.data.objects.remove(child, do_unlink=True)
    with bpy.data.libraries.load(args.model) as (src, dst):
        dst.objects = src.objects
    scene.frame_set(0)
    missing = []
    for o in dst.objects:
        if o is None:
            continue
        scene.collection.objects.link(o)
    for name in PART_IDS:
        target = next((o for o in dst.objects if o is not None and o.name.split(".")[0] == name), None)
        if target is None:
            missing.append(name)
            continue
        driver = drivers[name]
        target.parent = driver
        target.matrix_parent_inverse = driver.matrix_world.inverted()
    if missing:
        print("WARNING: groups missing in the .blend:", ", ".join(missing), flush=True)
else:
    bpy.ops.import_scene.gltf(filepath=args.model)

cam_obj = next(o for o in scene.objects if o.type == "CAMERA")
scene.camera = cam_obj
cam = cam_obj.data
cam.sensor_fit = "VERTICAL"
cam.shift_x = cfg["shift"]
cam.clip_start, cam.clip_end = 0.1, 200

starts = [o.animation_data.action.frame_range[0] for o in scene.objects if o.animation_data and o.animation_data.action]
first = int(min(starts)) if starts else 0

# Camera rig: distance scales with how exploded the machine is, so parts never leave the frame.
rig = bpy.data.objects.new("fit-rig", None)
scene.collection.objects.link(rig)
rig.location = (-0.2, 0, 1.5)  # look target, Blender Z-up
cam_obj.parent = rig
cam_obj.matrix_parent_inverse = rig.matrix_world.inverted()

for entry in look:
    f = first + entry["frame"]
    cam.lens = (cam.sensor_height / 2) / math.tan(math.radians(entry["fov"]) / 2)
    cam.keyframe_insert("lens", frame=f)
    s = cfg["fit"] + cfg["fit_spread"] * entry.get("spread", 0)
    rig.scale = (s, s, s)
    rig.keyframe_insert("scale", frame=f)

# Materials tuned for path tracing.
for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    p = m.node_tree.nodes.get("Principled BSDF")
    if not p:
        continue
    if m.name.startswith("tlv-glass"):
        # Tinted cab glass: no transmission (it was showing the bright floor and softbox as white
        # panels) and a soft, low specular so reflections read as sheen, not as blown highlights.
        p.inputs["Base Color"].default_value = (0.015, 0.02, 0.025, 1)
        p.inputs["Roughness"].default_value = 0.18
        p.inputs["Transmission Weight"].default_value = 0.0
        p.inputs["Alpha"].default_value = 1.0
        p.inputs["IOR"].default_value = 1.45
        p.inputs["Specular IOR Level"].default_value = 0.2
    if m.name.startswith("tlv-paint"):
        p.inputs["Base Color"].default_value = (0.86, 0.48, 0.0, 1)
        p.inputs["Coat Roughness"].default_value = 0.3

# Studio
world = bpy.data.worlds.new("studio")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs[1].default_value = light["world"]

floor_mat = bpy.data.materials.new("studio-floor")
floor_mat.use_nodes = True
fb = floor_mat.node_tree.nodes["Principled BSDF"]
fb.inputs["Base Color"].default_value = (0.008, 0.009, 0.011, 1)
fb.inputs["Roughness"].default_value = 0.5
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
bpy.context.object.data.materials.append(floor_mat)


def area(name, loc, rot, size, color, energy):
    d = bpy.data.lights.new(name, "AREA")
    d.shape = "RECTANGLE"; d.size = size[0]; d.size_y = size[1]
    d.color = color; d.energy = energy
    o = bpy.data.objects.new(name, d); scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = rot
    return d


key = area("key", (2, -3, 11), (math.radians(15), math.radians(8), 0), (6, 4), (1.0, 0.95, 0.88), light["key"])
rim_cool = area("rim-cool", (-8, 6, 4.5), (math.radians(70), 0, math.radians(-125)), (3, 5), (0.62, 0.77, 1.0), light["rim_cool"])
rim_warm = area("rim-warm", (7, 8, 3), (math.radians(75), 0, math.radians(140)), (3, 4), (1.0, 0.8, 0.5), light["rim_warm"])
for entry in look:
    f = first + entry["frame"]
    b = entry["blueprint"]
    key.energy = light["key"] * entry["key"]; key.keyframe_insert("energy", frame=f)
    rim_cool.energy = light["rim_cool"] * entry["rim"] * (1 + 0.5 * b); rim_cool.keyframe_insert("energy", frame=f)
    rim_warm.energy = light["rim_warm"] * entry["rim"] * entry["warmth"]; rim_warm.keyframe_insert("energy", frame=f)
    bg.inputs[0].default_value = (0.004 + 0.004 * b, 0.005 + 0.012 * b, 0.007 + 0.025 * b, 1)
    bg.inputs[0].keyframe_insert("default_value", frame=f)

# Render settings
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = args.samples
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.render.resolution_x, scene.render.resolution_y = cfg["width"], cfg["height"]
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Punchy"
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = args.quality
os.makedirs(args.out, exist_ok=True)

last = source_frames - 1
if args.keyframes:
    jobs = [(i, round(t / TIMELINE_END * last)) for i, t in enumerate(KEY_TIMES)]
    names = [f"key-{i + 1}" for i in range(len(jobs))]
else:
    n = cfg["frames"]
    jobs = [(i, round(i * last / (n - 1))) for i in range(n)]
    names = [f"frame-{src:04d}" for _, src in jobs]

manifest = {"variant": args.variant, "lighting": args.lighting, "samples": args.samples, "quality": args.quality,
            "width": cfg["width"], "height": cfg["height"], "sourceFrames": source_frames, "frames": []}
started = time.time()
for (i, src), name in zip(jobs, names):
    scene.frame_set(first + src)
    path = os.path.join(args.out, f"{name}.webp")
    scene.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    data = open(path, "rb").read()
    manifest["frames"].append({"file": f"{name}.webp", "sourceFrame": src, "bytes": len(data),
                               "sha256": hashlib.sha256(data).hexdigest()[:16]})
    print(f"rendered {name} in {time.time() - t:.1f}s", flush=True)

if args.posters and not args.keyframes:
    import shutil
    shutil.copy(os.path.join(args.out, manifest["frames"][0]["file"]), os.path.join(args.out, "poster.webp"))
    shutil.copy(os.path.join(args.out, manifest["frames"][-1]["file"]), os.path.join(args.out, "final.webp"))
manifest["totalBytes"] = sum(f["bytes"] for f in manifest["frames"])
manifest["renderSeconds"] = round(time.time() - started)
json.dump(manifest, open(os.path.join(args.out, "manifest.json"), "w"), indent=1)
print("manifest", manifest["totalBytes"], "bytes", flush=True)

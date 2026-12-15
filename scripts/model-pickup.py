"""
Original, generic double-cab pickup for TLV vehicle visuals (RFC-002.3). Not a real make or model:
proportions of the class only, no grille, badge or light signature of any manufacturer.

Renders a short turntable (studio lighting shared with the assembly pipeline) as WebP + manifest.
  bpy-venv/bin/python scripts/model-pickup.py --out out/vehicle/desktop --width 1280 --height 720 --frames 24
"""
import argparse, hashlib, json, math, os, sys, time

import bpy  # noqa: E402
import addon_utils  # noqa: E402
import bmesh  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True)
ap.add_argument("--width", type=int, default=1280)
ap.add_argument("--height", type=int, default=720)
ap.add_argument("--frames", type=int, default=24)
ap.add_argument("--samples", type=int, default=32)
ap.add_argument("--quality", type=int, default=74)
ap.add_argument("--start", type=float, default=-40, help="start yaw (deg)")
ap.add_argument("--end", type=float, default=40, help="end yaw (deg)")
ap.add_argument("--distance", type=float, default=11.0)
ap.add_argument("--save-blend", default="")
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:])

bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable("cycles", default_set=True)
scene = bpy.context.scene
root = bpy.data.objects.new("tlv-pickup", None)
scene.collection.objects.link(root)


def material(name, color, metallic=0.0, rough=0.5, coat=0.0, emission=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Metallic"].default_value = metallic
    p.inputs["Roughness"].default_value = rough
    p.inputs["Coat Weight"].default_value = coat
    p.inputs["Coat Roughness"].default_value = 0.08
    if emission:
        p.inputs["Emission Color"].default_value = (*emission, 1)
        p.inputs["Emission Strength"].default_value = 2.0
    return m


PAINT = material("pickup-paint", (0.6, 0.62, 0.64), metallic=0.75, rough=0.32, coat=0.9)
TRIM = material("pickup-trim", (0.018, 0.019, 0.021), rough=0.55)
GLASS = material("pickup-glass", (0.01, 0.012, 0.015), rough=0.08)
CHROME = material("pickup-chrome", (0.8, 0.82, 0.85), metallic=1.0, rough=0.12)
RUBBER = material("pickup-rubber", (0.02, 0.02, 0.02), rough=0.9)
RIM = material("pickup-rim", (0.55, 0.57, 0.6), metallic=1.0, rough=0.25)
LAMP = material("pickup-lamp", (0.9, 0.9, 0.85), rough=0.1, emission=(1.0, 0.95, 0.85))
TAIL = material("pickup-tail", (0.5, 0.02, 0.02), rough=0.2, emission=(0.6, 0.02, 0.02))


def obj(name, mesh, mat, bevel=0.0, smooth=True):
    o = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(o)
    o.parent = root
    o.data.materials.append(mat)
    if bevel:
        mod = o.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = "ANGLE"
    if smooth:
        for poly in o.data.polygons:
            poly.use_smooth = True
        try:
            o.modifiers.new("autosmooth", "SMOOTH_BY_ANGLE")
        except Exception:
            pass
    return o


def prism(name, profile, width, y=0.0, mat=PAINT, bevel=0.04):
    """Side profile (x forward, z up) extruded across y."""
    bm = bmesh.new()
    verts = [bm.verts.new((x, y - width / 2, z)) for x, z in profile]
    face = bm.faces.new(verts)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    for v in [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]:
        v.co.y += width
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return obj(name, me, mat, bevel)


def box(name, size, loc, mat, bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.parent = root
    o.data.materials.append(mat)
    if bevel:
        m = o.modifiers.new("bevel", "BEVEL"); m.width = bevel; m.segments = 2
    return o


def cylinder(name, r, depth, loc, mat, rot=(math.pi / 2, 0, 0), verts=48, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=verts)
    o = bpy.context.object
    o.name = name
    o.parent = root
    o.data.materials.append(mat)
    for poly in o.data.polygons:
        poly.use_smooth = True
    if bevel:
        m = o.modifiers.new("bevel", "BEVEL"); m.width = bevel; m.segments = 3; m.limit_method = "ANGLE"
    return o


# Dimensions (m): length 5.35, width 1.86, height 1.82, wheelbase 3.2, wheel radius 0.4
W = 1.86
REAR_AXLE, FRONT_AXLE, R = 0.95, 4.15, 0.40

lower = prism("body-lower", [(0.0, 0.52), (0.05, 1.02), (3.55, 1.08), (4.95, 1.0), (5.3, 0.9), (5.35, 0.62), (5.2, 0.48), (0.15, 0.46)], W)
for ax in (REAR_AXLE, FRONT_AXLE):  # wheel wells
    cut = cylinder(f"well-{ax}", R + 0.07, W + 0.2, (ax, 0, R), TRIM)
    b = lower.modifiers.new(f"well-{ax}", "BOOLEAN"); b.object = cut; b.operation = "DIFFERENCE"; b.solver = "EXACT"
    cut.hide_render = True; cut.hide_viewport = True
# lower must apply boolean before bevel for clean edges
lower.modifiers.move(lower.modifiers.find("bevel"), len(lower.modifiers) - 1)

cab = prism("cab-glass", [(1.55, 1.06), (1.7, 1.78), (3.05, 1.8), (3.75, 1.1)], W - 0.18, mat=GLASS, bevel=0.06)
roof = prism("cab-roof", [(1.62, 1.74), (1.68, 1.83), (3.08, 1.84), (3.16, 1.76)], W - 0.12, mat=PAINT, bevel=0.03)
for name, prof in {
    "pillar-b": [(2.55, 1.08), (2.6, 1.8), (2.68, 1.8), (2.63, 1.08)],
    "pillar-c": [(1.55, 1.06), (1.7, 1.79), (1.8, 1.79), (1.66, 1.06)],
    "pillar-a": [(3.62, 1.1), (3.0, 1.79), (3.08, 1.79), (3.72, 1.1)],
}.items():
    for side in (-1, 1):
        prism(f"{name}-{side}", prof, 0.06, y=side * (W - 0.16) / 2, mat=PAINT, bevel=0.01)
prism("hood", [(3.7, 1.06), (5.0, 1.0), (5.3, 0.9), (5.3, 0.98), (5.0, 1.09), (3.75, 1.12)], W - 0.06, mat=PAINT, bevel=0.03)

# Bed: walls and floor (open top)
for side in (-1, 1):
    prism(f"bed-wall-{side}", [(0.02, 0.98), (0.02, 1.12), (1.56, 1.12), (1.56, 0.98)], 0.07, y=side * (W / 2 - 0.035), mat=PAINT, bevel=0.015)
box("bed-floor", (1.5, W - 0.1, 0.04), (0.8, 0, 0.98), TRIM)
box("tailgate", (0.06, W - 0.04, 0.6), (0.02, 0, 0.82), PAINT, bevel=0.02)

# Front: grille, lamps, bumper; rear: lamps, bumper
box("grille", (0.05, 1.1, 0.3), (5.32, 0, 0.72), TRIM, bevel=0.015)
for i in range(4):
    box(f"grille-bar-{i}", (0.03, 1.0, 0.018), (5.35, 0, 0.62 + i * 0.065), CHROME, bevel=0.0)
for side in (-1, 1):
    box(f"headlamp-{side}", (0.06, 0.34, 0.09), (5.3, side * 0.68, 0.86), LAMP, bevel=0.012)
    box(f"taillamp-{side}", (0.05, 0.08, 0.32), (0.0, side * 0.86, 0.96), TAIL, bevel=0.01)
    box(f"mirror-{side}", (0.14, 0.05, 0.12), (3.55, side * 1.02, 1.22), TRIM, bevel=0.015)
    box(f"door-line-f-{side}", (0.012, 0.004, 0.62), (2.62, side * (W / 2 + 0.001), 0.76), TRIM, bevel=0)
    box(f"door-line-r-{side}", (0.012, 0.004, 0.62), (1.6, side * (W / 2 + 0.001), 0.76), TRIM, bevel=0)
    box(f"step-{side}", (2.0, 0.12, 0.04), (2.6, side * (W / 2 + 0.05), 0.42), TRIM)
box("bumper-front", (0.2, W + 0.02, 0.18), (5.36, 0, 0.5), TRIM, bevel=0.04)
box("bumper-rear", (0.16, W, 0.16), (-0.02, 0, 0.5), CHROME, bevel=0.03)

# Wheels
for ax in (REAR_AXLE, FRONT_AXLE):
    for side in (-1, 1):
        y = side * (W / 2 - 0.12)
        bpy.ops.mesh.primitive_torus_add(major_radius=R - 0.11, minor_radius=0.13, location=(ax, y, R), rotation=(math.pi / 2, 0, 0), major_segments=64, minor_segments=20)
        tire = bpy.context.object; tire.name = f"tire-{ax}-{side}"; tire.parent = root; tire.scale = (1, 1, 1.55)
        tire.data.materials.append(RUBBER)
        for poly in tire.data.polygons: poly.use_smooth = True
        cylinder(f"rim-{ax}-{side}", R - 0.15, 0.22, (ax, y, R), RIM, verts=48, bevel=0.01)
        for k in range(6):
            a = k / 6 * math.tau
            box(f"spoke-{ax}-{side}-{k}", (0.05, 0.03, R - 0.17), (ax + math.cos(a) * (R - 0.17) / 2, y + side * 0.115, R + math.sin(a) * (R - 0.17) / 2), CHROME, bevel=0.005).rotation_euler = (0, -a + math.pi / 2, 0)
        cylinder(f"hub-{ax}-{side}", 0.07, 0.24, (ax, y, R), CHROME, verts=24)

# Centre the model: rotate around its own middle
for o in root.children:
    o.location.x -= 2.67

# Studio (same family as the assembly render)
world = bpy.data.worlds.new("studio"); scene.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.005, 0.006, 0.008, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.25
fm = material("floor", (0.008, 0.009, 0.011), rough=0.45)
bpy.ops.mesh.primitive_plane_add(size=80); bpy.context.object.data.materials.append(fm)


def area(name, loc, rot, size, color, energy):
    d = bpy.data.lights.new(name, "AREA"); d.shape = "RECTANGLE"; d.size, d.size_y = size; d.color = color; d.energy = energy
    o = bpy.data.objects.new(name, d); scene.collection.objects.link(o); o.location = loc; o.rotation_euler = rot


area("key", (1, -2, 9), (math.radians(12), 0, 0), (7, 4), (1, 0.95, 0.9), 1300)
area("rim-cool", (-7, 6, 3.5), (math.radians(72), 0, math.radians(-130)), (3, 5), (0.62, 0.77, 1.0), 1700)
area("rim-warm", (7, 6, 2.5), (math.radians(75), 0, math.radians(135)), (3, 4), (1.0, 0.8, 0.5), 1100)
area("strip", (0, -7, 2.2), (math.radians(90), 0, 0), (8, 0.5), (1, 1, 1), 260)  # long reflection line on the flank

cam_data = bpy.data.cameras.new("cam"); cam_data.lens = 58; cam_data.sensor_fit = "VERTICAL"
cam = bpy.data.objects.new("cam", cam_data); scene.collection.objects.link(cam); scene.camera = cam
aspect = args.width / args.height
dist = args.distance * (1.0 if aspect >= 1.2 else 1.45)
cam.location = (0, -dist, 1.55)
cam.rotation_euler = (math.radians(84), 0, 0)

scene.render.engine = "CYCLES"; scene.cycles.device = "CPU"; scene.cycles.samples = args.samples; scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = args.width, args.height
scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Punchy"
scene.render.image_settings.file_format = "WEBP"; scene.render.image_settings.quality = args.quality
os.makedirs(args.out, exist_ok=True)
if args.save_blend:
    bpy.ops.wm.save_as_mainfile(filepath=args.save_blend)

manifest = {"subject": "generic double-cab pickup (original, procedural)", "width": args.width, "height": args.height, "frames": []}
for i in range(args.frames):
    yaw = args.start + (args.end - args.start) * (i / max(1, args.frames - 1))
    root.rotation_euler = (0, 0, math.radians(yaw))
    path = os.path.join(args.out, f"frame-{i:04d}.webp")
    scene.render.filepath = path
    t = time.time(); bpy.ops.render.render(write_still=True)
    data = open(path, "rb").read()
    manifest["frames"].append({"file": os.path.basename(path), "yaw": round(yaw, 2), "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()[:16]})
    print(f"rendered {i} yaw {yaw:.1f} in {time.time() - t:.1f}s", flush=True)
manifest["totalBytes"] = sum(f["bytes"] for f in manifest["frames"])
json.dump(manifest, open(os.path.join(args.out, "manifest.json"), "w"), indent=1)

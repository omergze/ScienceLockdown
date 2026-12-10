"""
NÖBETÇİ güvenlik robotu — özgün, betikle üretilen düşük poligonlu model.

Çalıştırma:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/blender/security_robot.py

Çıktı: public/models/security_robot.glb
Oyun kodu şu düğüm adlarını arar: body, head, visor, beacon, wheel_L, wheel_R
ve şu malzeme adlarını: Eye, Beacon.
Blender'da +Y yönü robotun önüdür (glTF'te −Z).
"""
import math
import os

import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "models", "security_robot.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metallic=0.0, roughness=0.5, emission=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = strength
    return m


SHELL = material("Shell", (0.42, 0.45, 0.48), 0.65, 0.34)
DARK = material("Dark", (0.025, 0.028, 0.034), 0.7, 0.48)
ACCENT = material("Accent", (0.75, 0.22, 0.03), 0.25, 0.45)
RUBBER = material("Rubber", (0.012, 0.012, 0.013), 0.0, 0.85)
EYE = material("Eye", (0.02, 0.02, 0.02), 0.0, 0.25, (0.2, 0.8, 1.0), 3.0)
BEACON = material("Beacon", (0.02, 0.02, 0.02), 0.0, 0.25, (0.2, 0.8, 1.0), 2.0)


def finish(obj, mat, bevel=0.0, segments=2, smooth=True):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel > 0:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(40)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth:
        bpy.ops.object.shade_auto_smooth(angle=math.radians(40))
    return obj


def box(size, loc, mat, bevel=0.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    return finish(o, mat, bevel)


def cyl(radius, depth, loc, mat, verts=24, rot=(0, 0, 0), bevel=0.012, radius2=None):
    if radius2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=radius, radius2=radius2, depth=depth, location=loc, rotation=rot)
    return finish(bpy.context.object, mat, bevel)


def join(parts, name, origin):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    o.data.name = name
    bpy.context.scene.cursor.location = origin
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return o


HALF = math.radians(90)

# ---------- gövde ----------
body = join(
    [
        # şasi
        box((0.56, 0.70, 0.22), (0, 0, 0.30), DARK, 0.07),
        box((0.50, 0.60, 0.07), (0, 0.01, 0.44), SHELL, 0.03),
        # ön tampon ve uyarı şeridi
        box((0.50, 0.06, 0.09), (0, 0.36, 0.27), ACCENT, 0.02),
        box((0.36, 0.04, 0.05), (0, -0.36, 0.30), ACCENT, 0.012),
        # bel kolonu
        cyl(0.13, 0.26, (0, 0, 0.60), DARK),
        cyl(0.17, 0.04, (0, 0, 0.55), SHELL),
        cyl(0.15, 0.03, (0, 0, 0.66), SHELL),
        # gövde
        cyl(0.20, 0.46, (0, 0, 0.97), SHELL, verts=8, rot=(0, 0, math.radians(22.5)), bevel=0.035, radius2=0.30),
        cyl(0.31, 0.07, (0, 0, 1.225), DARK, verts=8, rot=(0, 0, math.radians(22.5)), bevel=0.02),
        # göğüs plakası
        box((0.22, 0.05, 0.24), (0, 0.255, 1.00), DARK, 0.02, rot=(math.radians(-11), 0, 0)),
        box((0.14, 0.02, 0.025), (0, 0.285, 1.07), ACCENT, 0.004, rot=(math.radians(-11), 0, 0)),
        box((0.14, 0.02, 0.025), (0, 0.272, 1.00), ACCENT, 0.004, rot=(math.radians(-11), 0, 0)),
        # sırt güç paketi
        box((0.28, 0.14, 0.30), (0, -0.28, 1.02), DARK, 0.035),
        *[box((0.22, 0.02, 0.022), (0, -0.355, 0.93 + i * 0.06), SHELL, 0.004) for i in range(4)],
        # omuzlar ve sensör kolları
        *[cyl(0.085, 0.09, (s * 0.33, 0, 1.15), DARK, rot=(0, HALF, 0)) for s in (-1, 1)],
        *[box((0.075, 0.10, 0.34), (s * 0.385, 0.015, 0.98), SHELL, 0.025) for s in (-1, 1)],
        *[box((0.085, 0.12, 0.09), (s * 0.385, 0.03, 0.78), DARK, 0.02) for s in (-1, 1)],
        *[cyl(0.014, 0.08, (s * 0.385, 0.11, 0.78), ACCENT, verts=10, rot=(HALF, 0, 0), bevel=0) for s in (-1, 1)],
        # boyun
        cyl(0.08, 0.10, (0, 0, 1.30), DARK),
    ],
    "body",
    (0, 0, 0),
)

# ---------- tekerlekler ----------
for side, tag in ((-1, "L"), (1, "R")):
    x = side * 0.345
    parts = [
        cyl(0.22, 0.12, (x, 0, 0.22), RUBBER, verts=28, rot=(0, HALF, 0), bevel=0.028),
        cyl(0.13, 0.135, (x, 0, 0.22), SHELL, verts=20, rot=(0, HALF, 0)),
        cyl(0.045, 0.17, (x, 0, 0.22), ACCENT, verts=12, rot=(0, HALF, 0), bevel=0.006),
        # dönüşün görülebilmesi için jant kolları
        box((0.142, 0.22, 0.03), (x, 0, 0.22), DARK, 0.006),
        box((0.142, 0.03, 0.22), (x, 0, 0.22), DARK, 0.006),
    ]
    join(parts, f"wheel_{tag}", (x, 0, 0.22))

# ---------- baş ----------
head = join(
    [
        box((0.40, 0.34, 0.22), (0, 0, 1.47), SHELL, 0.085),
        box((0.34, 0.06, 0.13), (0, 0.155, 1.47), DARK, 0.03),
        *[cyl(0.06, 0.05, (s * 0.215, 0, 1.47), DARK, verts=16, rot=(0, HALF, 0)) for s in (-1, 1)],
        box((0.22, 0.20, 0.025), (0, -0.02, 1.585), DARK, 0.008),
        cyl(0.008, 0.16, (-0.13, -0.09, 1.65), DARK, verts=8, bevel=0),
    ],
    "head",
    (0, 0, 1.36),
)
visor = box((0.27, 0.025, 0.052), (0, 0.188, 1.475), EYE, 0.012)
visor.name = "visor"
beacon = cyl(0.055, 0.06, (0, -0.02, 1.625), BEACON, verts=16, bevel=0.02)
beacon.name = "beacon"
for child in (visor, beacon):
    child.parent = head
    child.matrix_parent_inverse = head.matrix_world.inverted()

bpy.context.view_layer.update()
tris = 0
for o in bpy.data.objects:
    if o.type == "MESH":
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True, export_cameras=False, export_lights=False)
print(f"ROBOT_TRIS={tris} BYTES={os.path.getsize(OUT)} OUT={OUT}")

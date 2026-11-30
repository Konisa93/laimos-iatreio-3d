"""Ιατρείο Β΄ ορόφου, Παναγή Κυριακού 12 — blueprint scene.

Walls, openings and furniture positions are the ones traced from the architect's PDF (1:50, points) for the web
walkthrough (iatreio-3d/app.js); this script rebuilds them in Blender with Poly Haven materials and models.

    blender -b --factory-startup -P build.py -- waiting office bath exam tv dollhouse --samples 128 --res 1920x1080
"""
import math
import os
import sys
import time

import bmesh
import bpy
from mathutils import Vector

SKILL = os.environ.get("BLUEPRINT_SKILL", os.path.join(os.path.expanduser("~"), ".claude", "skills", "blueprint"))
sys.path.insert(0, os.path.join(SKILL, "kit"))
import bkit as K  # noqa: E402

t0 = time.time()
OPTS, SHOTS = K.args(("waiting",))
scene = K.setup(OPTS, samples=128, res="1920x1080")
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("BLUEPRINT_OUT", os.path.join(HERE, "out"))
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- plan units: PDF points at 1:50 → metres
S, OX, OY = 56.6929, 326.3, 276.5
H = 2.90


def P(x, y):
    return Vector(((x - OX) / S, -(y - OY) / S))


def R(x0, y0, x1, y1):
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]


INTERIOR = bpy.data.collections.new("interior_only")  # ceiling and downlights: hidden in the dollhouse
scene.collection.children.link(INTERIOR)

# ---------------------------------------------------------------- materials (Poly Haven CC0)
def warm(m, rgb):
    """Multiply a textured material by a colour (beige travertine from a white marble scan)."""
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N["Principled BSDF"]
    src = b.inputs["Base Color"].links[0].from_socket
    L.new(K.mix_rgb(N, L, 1.0, src, (*rgb, 1), "MULTIPLY"), b.inputs["Base Color"])
    return m


M = {
    "plaster": K.principled("plaster", (0.9, 0.87, 0.82), rough=0.88),
    "floor": K.textured("floor", "laminate_floor_02", 1.7, value=1.18, sat=0.82, rough=(0.35, 0.28), normal=0.7),   # light oak planks with bevelled joints
    "marble_white": K.textured("marble_white", "marble_01", 1.2, value=1.06, sat=0.35, rough=(0.1, 0.05), normal=0.1),   # polished white marble
    "oak": K.textured("oak", "oak_veneer_01", 1.83, value=1.05, rough=(0.4, 0.35)),
    "oak_dark": K.textured("oak_dark", "oak_veneer_01", 1.83, value=0.55, rough=(0.4, 0.4)),
    "trav": warm(K.textured("travertine", "marble_01", 1.5, rough=(0.35, 0.3), normal=0.3), (0.95, 0.84, 0.68)),
    "tile_floor": K.boards(warm(K.textured("tile_floor", "marble_01", 1.5, rough=(0.3, 0.25)), (0.98, 0.94, 0.88)), 0.6, 1.2, axis="x", seam=(0.9, 0.86, 0.8), shade=0.96),
    "tile_wall": K.boards(warm(K.textured("tile_wall", "marble_01", 1.5, rough=(0.3, 0.25)), (0.98, 0.94, 0.88)), 1.2, 0.6, axis="z", seam=(0.9, 0.86, 0.8), shade=0.96),
    "boucle": K.fabric("boucle", (0.9, 0.87, 0.81), rough=0.95, bump=0.9, size=0.3, nmap="wool_boucle"),
    "boucle_sand": K.fabric("boucle_sand", (0.8, 0.73, 0.62), rough=0.95, bump=0.9, size=0.3, nmap="wool_boucle"),
    "linen": K.fabric("linen", (0.78, 0.71, 0.6), rough=0.95, bump=0.5, size=0.3, nmap="rough_linen"),
    "leather": K.principled("leather", (0.88, 0.85, 0.8), rough=0.45),
    "leather_tan": warm(K.textured("leather_tan", "fabric_leather_01", 0.4, rough=(0.5, 0.3)), (0.95, 0.72, 0.5)),
    "paver": K.textured("paver", "large_floor_tiles_02", 3.0, value=1.1, rough=(0.5, 0.4)),
    "white": K.principled("ceramic", (0.93, 0.93, 0.92), rough=0.12),
    "black": K.principled("black", (0.02, 0.02, 0.02), rough=0.35, metal=0.5),
    "frame": K.principled("frame", (0.03, 0.03, 0.03), rough=0.45, metal=0.6),
    "brass": K.principled("brass", (0.8, 0.6, 0.36), rough=0.22, metal=1.0),
    "steel": K.principled("steel", (0.72, 0.7, 0.67), rough=0.28, metal=1.0),
    "mirror": K.principled("mirror", (0.95, 0.95, 0.95), rough=0.02, metal=1.0),
    "glass": K.glass("glass"),
    "screen": K.principled("screen", (0.01, 0.012, 0.015), rough=0.08),
    "led": K.emissive("led", (1.0, 0.85, 0.66), 3.0),
    "downlight": K.emissive("downlight", (1.0, 0.86, 0.68), 30.0),
}


def sheer_mat():
    m, N, L, b = K.new_mat("sheer")
    K.inp(b, "Base Color", (0.93, 0.91, 0.87, 1))
    K.inp(b, "Roughness", 0.95)
    tl = N.new("ShaderNodeBsdfTranslucent")
    tl.inputs["Color"].default_value = (0.96, 0.92, 0.85, 1)
    tr = N.new("ShaderNodeBsdfTransparent")
    a = N.new("ShaderNodeMixShader")
    a.inputs[0].default_value = 0.55
    L.new(b.outputs[0], a.inputs[1])
    L.new(tl.outputs[0], a.inputs[2])
    c = N.new("ShaderNodeMixShader")
    c.inputs[0].default_value = 0.35            # a little see-through, like a real sheer
    L.new(a.outputs[0], c.inputs[1])
    L.new(tr.outputs[0], c.inputs[2])
    L.new(c.outputs[0], N["Material Output"].inputs["Surface"])
    return m


M["sheer"] = sheer_mat()


# ---------------------------------------------------------------- geometry in plan points
def poly_m(poly):
    return [tuple(P(x, y)) for x, y in poly]


def wall(poly, z0=0.0, z1=H, mat="plaster", name="wall"):
    return K.prism(name, poly_m(poly), lambda x, y: z1, z1 - z0, M[mat])


def lintel(x0, y0, x1, y1, head=2.10):
    wall(R(x0, y0, x1, y1), head, H, name="lintel")


def pbox(name, x0, y0, x1, y1, z0, z1, mat, bevel=0.004, seg=2, coll=None):
    a, b = P(x0, y0), P(x1, y1)
    return K.box(name, a.x, b.x, a.y, b.y, z0, z1, M[mat] if isinstance(mat, str) else mat, bevel=bevel, seg=seg, coll=coll)


def pcyl(name, x, y, r, z0, z1, mat, r2=None, bevel=0.004, seg=2, verts=64):
    p = P(x, y)
    return K.cyl(name, p.x, p.y, r, z0, z1, M[mat], verts=verts, bevel=bevel, seg=seg, r2=r2)


def beam_p(name, a, b, z, w, h, mat):
    pa, pb = P(*a), P(*b)
    return K.beam(name, (pa.x, pa.y, z), (pb.x, pb.y, z), w, h, M[mat])


def place(mid, x, y, z=0.0, yaw=0.0, height=None, coll=None):
    p = P(x, y)
    o = K.place(mid, p.x, p.y, z=z, yaw=yaw, height=height)
    if coll:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        coll.objects.link(o)
    return o


def glazing(x0, y0, x1, y1, sill, head, mode="fixed"):
    if sill > 0:
        wall(R(x0, y0, x1, y1), 0, sill, name="sill")
    lintel(x0, y0, x1, y1, head)
    along_x = (x1 - x0) > (y1 - y0)
    c = (y0 + y1) / 2 if along_x else (x0 + x1) / 2
    a, b = (x0, x1) if along_x else (y0, y1)
    pt = (lambda s, off=0.0: (s, c + off)) if along_x else (lambda s, off=0.0: (c + off, s))
    f = 0.045 * S
    for s0, s1 in ((a, a + f), (b - f, b)):
        beam_p("frame", pt(s0), pt(s1), (sill + head) / 2, 0.07, head - sill, "frame")
    beam_p("frame", pt(a), pt(b), head - 0.0225, 0.07, 0.045, "frame")
    beam_p("frame", pt(a), pt(b), sill + 0.015, 0.07, 0.03, "frame")
    if mode == "slide":                         # second leaf parked over the first: half the width open
        mid = a + (b - a) * 0.52
        for o, s0, s1 in ((-0.022 * S, a + f, mid), (0.022 * S, a + f + 0.06 * S, mid + 0.06 * S)):
            beam_p("glass", pt(s0, o), pt(s1, o), (sill + head) / 2, 0.012, head - sill - 0.09, "glass")
            for e0, e1 in ((s0, s0 + f * 0.8), (s1 - f * 0.8, s1)):
                beam_p("frame", pt(e0, o), pt(e1, o), (sill + head) / 2, 0.04, head - sill - 0.09, "frame")
    else:
        beam_p("glass", pt(a + f), pt(b - f), (sill + head) / 2, 0.012, head - sill - 0.08, "glass")


def door_leaf(hx, hy, ex, ey):
    beam_p("door", (hx, hy), (ex, ey), 1.045, 0.042, 2.08, "oak")


# ---------------------------------------------------------------- shell
K.STAGE[0] = "walls"
wall([[312.1, 260.6], [425.3, 253.6], [426.4, 270.5], [331.9, 276.5], [331.9, 300.4], [312.1, 300.4]])
wall(R(306.4, 261.0, 312.1, 306.1))
wall(R(312.1, 300.4, 326.3, 306.1))
wall([[425.3, 253.6], [629.6, 240.7], [629.6, 254.9], [587.0, 257.6], [581.4, 258.0], [426.1, 267.7]])
wall([[629.6, 240.7], [658.0, 238.9], [658.0, 265.5], [629.6, 265.5]])
wall([[658.0, 238.9], [813.8, 229.2], [813.8, 243.4], [658.0, 253.1]])
wall(R(768.5, 243.4, 813.8, 268.8))
wall(R(813.8, 229.2, 830.9, 342.0))
wall(R(816.6, 341.4, 830.9, 419.0))
wall([[830.9, 228.1], [1007.6, 217.0], [1008.8, 276.5], [1011.7, 407.3], [997.6, 407.4], [994.7, 276.8], [994.3, 234.2], [895.6, 241.1], [830.6, 242.3]])
wall([[898.9, 409.7], [1011.7, 407.3], [1014.5, 534.7], [901.7, 537.2], [901.3, 523.1], [1000.1, 520.9], [997.9, 421.7], [899.2, 423.8]])
wall(R(899.2, 521.0, 915.0, 549.0))
wall(R(915.0, 423.8, 921.0, 521.0), mat="steel", name="lift_doors")
wall(R(830.9, 524.4, 850.2, 538.4))
glazing(850.2, 524.4, 899.2, 538.4, 0.90, 2.30)
lintel(816.6, 419.0, 830.9, 475.8)
wall(R(816.6, 475.8, 830.9, 583.8))
wall([[813.8, 583.8], [830.9, 583.8], [830.9, 538.4], [836.5, 538.4], [836.5, 657.8], [847.8, 657.8], [847.8, 702.8], [833.6, 702.8], [833.6, 731.5], [775.6, 731.5], [775.6, 711.6], [813.8, 711.6]])
glazing(696.1, 711.6, 775.6, 731.5, 1.10, 2.20)
wall([[615.4, 666.2], [658.0, 666.2], [658.0, 711.6], [696.1, 711.6], [696.1, 731.5], [638.0, 731.5], [638.0, 702.8], [623.9, 702.8], [623.9, 686.2], [615.4, 686.2]])
glazing(530.4, 666.2, 615.4, 686.2, 0, 2.20, "slide")
wall(R(479.3, 666.2, 530.4, 686.2))
glazing(394.3, 666.2, 479.3, 686.2, 0, 2.20, "slide")
wall(R(331.9, 666.2, 394.3, 686.2))
wall(R(312.1, 584.2, 331.9, 686.2))
wall(R(295.1, 657.8, 337.6, 703.2))
wall(R(306.4, 391.2, 326.3, 584.2))
wall(R(306.4, 584.2, 312.1, 657.8))
glazing(306.4, 306.1, 326.3, 391.2, 0, 2.20, "slide")
wall(R(581.4, 258.0, 587.0, 292.2))
lintel(581.4, 292.2, 587.0, 337.4)
wall(R(581.4, 337.4, 587.0, 452.2))
wall(R(326.3, 446.4, 363.1, 452.2))
lintel(363.1, 446.4, 453.8, 452.2)
wall(R(453.8, 446.4, 504.8, 452.2))
lintel(504.8, 446.4, 555.8, 452.2)
wall(R(555.8, 446.4, 587.0, 452.2))
lintel(490.7, 452.2, 496.3, 505.9)
wall(R(490.7, 505.9, 496.3, 666.2))
wall(R(587.0, 340.3, 762.8, 346.0))
wall(R(762.8, 244.0, 768.5, 346.0))
wall(R(728.8, 346.0, 734.4, 419.0))
wall(R(728.8, 413.4, 768.5, 419.0))
lintel(768.5, 413.4, 816.6, 419.0)

K.STAGE[0] = "doors"
door_leaf(553.8, 446.4, 553.8, 397.5)
door_leaf(490.7, 455.0, 441.0, 455.0)
door_leaf(588.2, 334.6, 633.5, 334.6)
door_leaf(810.6, 413.4, 810.6, 368.0)
door_leaf(816.4, 423.0, 759.7, 423.0)
beam_p("sliding_door", (363.1, 449.3), (410.0, 449.3), 1.045, 0.035, 2.07, "oak")
beam_p("sliding_door", (366.0, 444.3), (412.9, 444.3), 1.045, 0.035, 2.07, "oak")

# ---------------------------------------------------------------- slabs, floors, ceiling
K.STAGE[0] = "floor"
OUTLINE = [[306.4, 261.0], [629.6, 240.7], [1007.6, 217.0], [1008.8, 276.5], [1014.5, 534.7], [836.5, 538.4], [836.5, 657.8], [847.8, 657.8], [847.8, 702.8], [833.6, 702.8], [833.6, 731.5], [638.0, 731.5], [638.0, 702.8], [623.9, 702.8], [623.9, 686.2], [337.6, 686.2], [337.6, 703.2], [295.1, 703.2], [295.1, 657.8], [306.4, 657.8]]
K.prism("floor", poly_m(OUTLINE), lambda x, y: 0.0, 0.3, M["floor"])
BATH = R(587.0, 246.0, 762.8, 340.3)
WC = [[768.5, 268.8], [813.8, 268.8], [813.8, 413.4], [734.4, 413.4], [734.4, 346.0], [768.5, 346.0]]
for pl in (BATH, WC):
    K.prism("tile_floor", poly_m(pl), lambda x, y: 0.012, 0.01, M["tile_floor"])
for b in ([[244.1, 566.8], [306.4, 566.8], [306.4, 686.2], [623.9, 686.2], [623.9, 765.5], [244.1, 765.5]], R(258.2, 262.0, 306.4, 405.5)):
    K.prism("balcony", poly_m(b), lambda x, y: -0.02, 0.3, M["paver"])
ceil_west = K.clip_poly(OUTLINE, 1, 0, 831.0)
ceil_lobby = K.clip_poly(K.clip_poly(OUTLINE, -1, 0, -831.0), 0, -1, -412.0)
ceil_stair = K.clip_poly(K.clip_poly(K.clip_poly(OUTLINE, -1, 0, -831.0), 0, 1, 412.0), 0, -1, -200.0)
for pl in (ceil_west, ceil_lobby, ceil_stair):
    o = K.prism("ceiling", poly_m(pl), lambda x, y: H + 0.25, 0.25, M["plaster"])
    for c in list(o.users_collection):
        c.objects.unlink(o)
    INTERIOR.objects.link(o)


def rail(x0, y0, x1, y1):
    pbox("rail_shoe", x0, y0, x1, y1, -0.02, 0.07, "frame")
    along_x = (x1 - x0) > (y1 - y0)
    a, b = ((x0, (y0 + y1) / 2), (x1, (y0 + y1) / 2)) if along_x else (((x0 + x1) / 2, y0), ((x0 + x1) / 2, y1))
    beam_p("rail_glass", a, b, 0.55, 0.016, 1.0, "glass")


K.STAGE[0] = "balcony"
for r in ((244.1, 575.3, 252.6, 765.5), (252.6, 757.0, 615.4, 765.5), (615.4, 686.2, 623.9, 765.5), (272.4, 558.2, 306.4, 566.8),
          (263.9, 300.4, 272.4, 405.5), (272.4, 397.0, 306.4, 405.5)):
    rail(*r)
wall(R(244.1, 558.2, 272.4, 575.3), -0.02, 1.1, name="parapet")
wall(R(258.2, 264.0, 272.4, 300.4), -0.02, 1.1, name="parapet")
wall([[258.2, 264.0], [306.4, 261.0], [306.4, 269.5], [272.4, 271.7]], -0.02, 1.1, name="parapet")

# ---------------------------------------------------------------- spiral stair, 17 floating oak treads round a plaster core
K.STAGE[0] = "stair"
C = P(916.3, 322.9)
rise = (H + 0.3) / 18
K.box("stair_core", C.x - 0.21, C.x + 0.21, C.y - 0.21, C.y + 0.21, 0.0, H + 0.3, M["plaster"], bevel=0.06, seg=4)
for k in range(17):
    a = math.radians(100 - 19 * k)
    s0, s1 = a + math.radians(19 * 0.55), a - math.radians(19 * 0.55)
    pts = [(C.x + math.cos(t) * 0.24, C.y - math.sin(t) * 0.24) for t in (s0, s1)]
    arc = [(C.x + math.cos(s1 + (s0 - s1) * i / 8) * 1.42, C.y - math.sin(s1 + (s0 - s1) * i / 8) * 1.42) for i in range(9)]
    poly = [pts[1]] + arc + [pts[0]]
    z = (k + 1) * rise
    K.prism("tread", poly, lambda x, y, z=z: z, 0.055, M["oak"])

# ---------------------------------------------------------------- bathroom and WC tiles to 2.4 m
K.STAGE[0] = "builtin"
for pl in ([[587.0, 257.6], [629.6, 254.9], [629.6, 256.6], [588.7, 259.2], [588.7, 292.2], [587.0, 292.2]],
           [[629.6, 265.5], [658.0, 265.5], [658.0, 267.2], [629.6, 267.2]], R(656.3, 253.1, 658.0, 265.5),
           [[658.0, 253.1], [762.8, 246.6], [762.8, 248.3], [658.0, 254.8]], R(761.1, 248.3, 762.8, 338.6),
           R(587.0, 338.6, 762.8, 340.3), R(587.0, 337.4, 588.7, 338.6),
           R(768.5, 268.8, 813.8, 270.5), R(768.5, 270.5, 770.2, 346.0), R(734.4, 346.0, 768.5, 347.7),
           R(734.4, 347.7, 736.1, 411.7), R(736.1, 411.7, 768.5, 413.4), R(814.9, 270.5, 816.6, 413.4)):
    wall(pl, 0.012, 2.4, mat="tile_wall", name="tile")


# ---------------------------------------------------------------- furniture (positions from the plan, styling from the approved photos)
def tub_chair(x, y, fx, fy, r=0.38, mat="boucle"):
    """A rounded bouclé armchair: a C-shaped shell open toward (fx, fy) and a deep seat."""
    c, f = P(x, y), P(fx, fy)
    face = math.atan2(f.y - c.y, f.x - c.x)
    gap = math.radians(120)
    n = 28
    outer = [(c.x + r * math.cos(face + gap / 2 + (2 * math.pi - gap) * i / n), c.y + r * math.sin(face + gap / 2 + (2 * math.pi - gap) * i / n)) for i in range(n + 1)]
    inner = [(c.x + (r - 0.08) * math.cos(face + gap / 2 + (2 * math.pi - gap) * i / n), c.y + (r - 0.08) * math.sin(face + gap / 2 + (2 * math.pi - gap) * i / n)) for i in range(n + 1)]
    shell = K.prism("chair_shell", outer + inner[::-1], lambda X, Y: 0.72, 0.6, M[mat])
    K._finish(shell, 0.035, 5)
    K.cyl("chair_seat", c.x, c.y, r - 0.05, 0.12, 0.46, M[mat], bevel=0.07, seg=6)
    K.cyl("chair_base", c.x, c.y, r * 0.78, 0.0, 0.12, M["oak_dark"], bevel=0.01)


def wall_toilet(xc, y_wall):
    """Wall-hung WC facing +plan y: rimless bowl, slim seat, brass flush plate in the wall."""
    a = P(xc, y_wall)
    K.box("wc_bowl", a.x - 0.18, a.x + 0.18, a.y - 0.54, a.y, 0.12, 0.41, M["white"], bevel=0.12, seg=8)
    K.box("wc_seat", a.x - 0.182, a.x + 0.182, a.y - 0.53, a.y - 0.02, 0.41, 0.44, M["white"], bevel=0.014, seg=3)
    K.box("flush_plate", a.x - 0.12, a.x + 0.12, a.y - 0.012, a.y, 0.94, 1.1, M["brass"], bevel=0.004)


K.STAGE[0] = "furniture"
# ΓΡΑΦΕΙΟ
pbox("desk_body", 386, 337, 473, 380, 0.0, 0.70, "oak", bevel=0.01)
pbox("desk_top", 384, 333, 475, 384, 0.70, 0.745, "trav", bevel=0.006)
pbox("monitor", 416, 344, 448, 346.5, 0.8, 1.15, "black")
pbox("monitor_stand", 430, 346.5, 434, 352, 0.745, 0.82, "black")
pcyl("lamp_foot", 462, 345, 0.06, 0.745, 0.755, "brass"); pcyl("lamp_stem", 462, 345, 0.007, 0.755, 1.1, "brass", verts=12)
pcyl("lamp_shade", 462, 345, 0.09, 1.1, 1.18, "brass", r2=0.03)
pbox("chair_seat", 418, 306, 441, 330, 0.42, 0.5, "leather_tan", bevel=0.03, seg=4)
pbox("chair_back", 418, 302, 441, 308, 0.5, 1.05, "leather_tan", bevel=0.03, seg=4)
pcyl("chair_stem", 429.5, 318, 0.025, 0.1, 0.42, "steel", verts=16); pcyl("chair_foot", 429.5, 318, 0.26, 0.04, 0.07, "steel", verts=5)
tub_chair(371, 410, 400, 360); tub_chair(487, 410, 460, 360)
pbox("wardrobe", 426, 268, 581.4, 285.5, 0, 2.55, "oak")
for x in range(457, 581, 31):
    pbox("wardrobe_groove", x - 0.3, 285.4, x + 0.3, 285.7, 0.05, 2.5, "oak_dark", bevel=0.0)
pbox("tall_cabinet", 564.5, 343.6, 581.4, 446.4, 0, 2.1, "oak")
place("potted_plant_02", 345, 300, height=1.4, yaw=35)

# ΕΞΕΤΑΣΤΗΡΙΟ
pbox("couch_plinth", 339, 511, 368, 607, 0.06, 0.46, "oak", bevel=0.02)
pbox("couch_top", 335, 507, 372, 611, 0.46, 0.6, "leather", bevel=0.05, seg=5)
pbox("couch_head", 336, 508, 371, 531, 0.6, 0.67, "leather", bevel=0.04, seg=5)
pcyl("stool_seat", 401, 584, 0.19, 0.5, 0.58, "boucle", bevel=0.03, seg=4)
pcyl("stool_stem", 401, 584, 0.02, 0.06, 0.5, "brass", verts=16); pcyl("stool_foot", 401, 584, 0.2, 0.0, 0.04, "brass")
pbox("side_cabinet", 326.3, 470, 345, 497, 0, 0.82, "oak"); pbox("side_cabinet_top", 326.3, 470, 345.5, 497.5, 0.82, 0.85, "trav")
place("ceramic_vase_01", 336, 483, z=0.85, height=0.26)
place("potted_plant_02", 350, 642, height=1.35, yaw=125)

# ΑΝΑΜΟΝΗ — L-shaped bouclé sofa from real cushions
pbox("sofa_plinth", 761, 530, 807, 704, 0, 0.12, "oak_dark"); pbox("sofa_plinth", 674, 659, 761, 704, 0, 0.12, "oak_dark")
pbox("sofa_base", 758, 527, 810, 656, 0.12, 0.31, "boucle_sand", bevel=0.04, seg=4)
pbox("sofa_base", 671, 656, 810, 707, 0.12, 0.31, "boucle_sand", bevel=0.04, seg=4)
for y0, y1 in ((540, 597), (598, 655)):
    pbox("sofa_seat", 759, y0, 797, y1, 0.31, 0.46, "boucle", bevel=0.07, seg=6)
for x0, x1 in ((683, 739), (740, 796)):
    pbox("sofa_seat", x0, 657, x1, 695, 0.31, 0.46, "boucle", bevel=0.07, seg=6)
pbox("sofa_seat", 759, 656, 797, 695, 0.31, 0.46, "boucle", bevel=0.07, seg=6)
for y0, y1 in ((540, 597), (598, 655), (656, 707)):
    pbox("sofa_back", 797, y0, 810, y1, 0.31, 0.84, "boucle", bevel=0.08, seg=6)
for x0, x1 in ((683, 739), (740, 796)):
    pbox("sofa_back", x0, 695, x1, 707, 0.31, 0.84, "boucle", bevel=0.08, seg=6)
pbox("sofa_arm", 758, 527, 810, 540, 0.12, 0.62, "boucle_sand", bevel=0.07, seg=6)
pbox("sofa_arm", 671, 656, 683, 707, 0.12, 0.62, "boucle_sand", bevel=0.07, seg=6)
for x, y, yaw, mat in ((790, 563, 90, "linen"), (790, 618, 90, "boucle_sand"), (710, 688, 0, "linen"), (765, 688, 0, "boucle_sand")):
    p = P(x, y)
    K.obox("pillow", (p.x, p.y, 0.66), (0.46, 0.14, 0.44), (math.radians(-16), 0, math.radians(yaw)), M[mat], bevel=0.06, seg=6)
pcyl("table_base", 710, 588, 0.26, 0.0, 0.33, "marble_white", r2=0.2, bevel=0.01)
pcyl("table_top", 710, 588, 0.44, 0.33, 0.39, "marble_white", bevel=0.012, seg=3)
place("ceramic_vase_01", 702, 582, z=0.39, height=0.24)
for y in (561, 603):
    pcyl("pouf", 636, y, 0.27, 0.0, 0.43, "boucle", bevel=0.12, seg=8)
tub_chair(790, 497, 700, 560, 0.4, "boucle_sand")
place("modern_wooden_cabinet", 508, 586, yaw=-90, height=0.62)
pbox("tv", 496.4, 557, 498.5, 616, 0.98, 1.62, "black")
pbox("tv_screen", 498.5, 558.5, 498.7, 614.5, 1.0, 1.6, "screen", bevel=0.0)
place("ceramic_vase_03", 509, 548, z=0.62, height=0.32)
place("potted_plant_01", 510, 515, height=1.15, yaw=40)

# ΥΠΟΔΟΧΗ — slatted oak counter, travertine top, cabinetry
pbox("counter_top", 590, 415, 675, 449, 1.02, 1.07, "trav", bevel=0.006)
pbox("counter_body", 592, 417, 673, 446, 0, 1.02, "oak_dark")
x = 591.0
while x < 675:
    pbox("counter_slat", x, 446, x + 1.7, 449.5, 0.04, 1.0, "oak", bevel=0.002)
    x += 3.4
pbox("counter_led", 592, 449.4, 673, 449.6, 0.02, 0.04, "led", bevel=0.0)
pbox("counter_desk", 592, 417, 673, 432, 0.74, 0.77, "oak")
pbox("counter_monitor", 620, 425, 646, 427, 1.07, 1.4, "black")
pbox("rec_chair_seat", 620, 390, 646, 412, 0.42, 0.5, "leather_tan", bevel=0.03, seg=4)
pbox("rec_chair_back", 620, 386, 646, 392, 0.5, 0.95, "leather_tan", bevel=0.03, seg=4)
pbox("back_cabinet", 588, 346, 728.8, 364, 0, 0.9, "oak"); pbox("back_top", 588, 346, 728.8, 363, 0.9, 0.93, "trav")
pbox("upper_cabinet", 588, 346, 728.8, 356, 1.5, 2.55, "oak"); pbox("upper_led", 588, 356, 728.8, 356.3, 1.48, 1.5, "led", bevel=0.0)
place("potted_plant_04", 662, 432, z=1.07, height=0.32)

# ΛΟΥΤΡΟ — floating oak vanity, stone basin, brass, backlit mirror, WC, walk-in shower
pbox("vanity", 650, 314, 717, 340, 0.45, 0.82, "oak", bevel=0.01)
pbox("vanity_top", 650, 313.5, 717, 340, 0.82, 0.85, "trav")
pbox("basin", 670, 318, 697, 334, 0.85, 0.98, "trav", bevel=0.025, seg=4)
pbox("spout", 681.5, 333, 685.5, 339.7, 1.08, 1.1, "brass")
pbox("mirror_glow", 653, 340.0, 714, 340.25, 1.02, 1.98, "led", bevel=0.0)
pbox("mirror", 655, 339.6, 712, 340.2, 1.05, 1.95, "mirror", bevel=0.002)
wall_toilet(686.7, 252.6)
beam_p("shower_glass", (723, 251), (723, 302), 1.015, 0.01, 1.97, "glass")
pbox("glass_shoe", 722.3, 251, 723.7, 302, 0.03, 0.05, "brass", bevel=0.0)
pbox("stabiliser", 723, 290, 761, 291, 1.98, 2.0, "brass", bevel=0.0)
pbox("shower_tray", 724, 250, 761, 300, 0.012, 0.03, "trav", bevel=0.003)
pbox("drain", 725, 251.5, 760, 253, 0.03, 0.033, "brass", bevel=0.0)
pcyl("rain_head", 745, 270, 0.13, 2.04, 2.055, "brass", bevel=0.003)
pbox("rain_arm", 745, 268.5, 761, 271.5, 2.05, 2.065, "brass", bevel=0.0)
mixer = pcyl("mixer_plate", 760.6, 278, 0.08, 1.05, 1.17, "brass", bevel=0.003)
pbox("mixer_lever", 757, 276.5, 760, 279.5, 1.1, 1.12, "brass", bevel=0.0)
pbox("niche", 758.4, 262, 761.1, 290, 1.25, 1.6, "tile_wall", bevel=0.0)
pbox("towel_rail", 598, 336.8, 640, 337.6, 1.0, 1.02, "brass", bevel=0.0); pbox("towel_rail", 598, 336.8, 640, 337.6, 1.2, 1.22, "brass", bevel=0.0)
pbox("towel", 598, 335.2, 640, 336.8, 0.9, 1.19, "linen", bevel=0.01)

# warm LED cove along the bathroom ceiling and a soft ceiling light (the room has no window)
K.STAGE[0] = "ceiling"
for x0, x1 in ((590, 760),):
    a, b = P(x0, 300), P(x1, 300)
    o = K.light("bath_cove", "AREA", ((a.x + b.x) / 2, a.y, H - 0.08), 35, color=(1.0, 0.95, 0.88), size=(b.x - a.x), size_y=0.6, rot=(0, 0, 0))
    for c in list(o.users_collection):
        c.objects.unlink(o)
    INTERIOR.objects.link(o)
pbox("bath_cove_strip", 588.7, 262, 761, 264, H - 0.12, H - 0.1, "led", bevel=0.0)
pbox("bath_cove_strip", 588.7, 336, 761, 338, H - 0.12, H - 0.1, "led", bevel=0.0)
K.STAGE[0] = "furniture"

# WC
wall_toilet(793, 270.5)
pbox("wc_shelf", 734.4, 360, 750, 398, 0.76, 0.8, "oak", bevel=0.008)
pcyl("wc_basin", 742, 379, 0.15, 0.8, 0.94, "trav", r2=0.11, bevel=0.02, seg=3)
pbox("wc_mirror", 734.5, 365, 735.2, 393, 1.05, 1.75, "mirror", bevel=0.002)

# balconies
pbox("bench", 300, 712, 320, 745, 0, 0.42, "oak", bevel=0.02)
pbox("daybed", 430, 715, 488, 745, 0, 0.3, "oak", bevel=0.02)
pbox("daybed_cushion", 436, 717, 482, 743, 0.3, 0.42, "linen", bevel=0.04, seg=4)
place("potted_plant_01", 289, 286, height=1.0)

# sheer curtains, gathered at both sides of every glazed opening
K.STAGE[0] = "decor"


def curtain(ax, ay, bx, by, amp=0.03, period=0.15, z0=0.02, z1=H - 0.04):
    a, b = P(ax, ay), P(bx, by)
    d = (b - a)
    L_ = d.length
    t = d.normalized()
    nrm = Vector((-t.y, t.x))
    bm = bmesh.new()
    n = max(8, int(L_ / period * 8))
    rows = []
    for zz in (z0, z1):
        row = []
        for k in range(n + 1):
            u = L_ * k / n
            p = a + t * u + nrm * (amp * math.sin(2 * math.pi * u / period))
            row.append(bm.verts.new((p.x, p.y, zz)))
        rows.append(row)
    for k in range(n):
        bm.faces.new((rows[0][k], rows[0][k + 1], rows[1][k + 1], rows[1][k]))
    o = K._obj("curtain", bm, [M["sheer"]])
    o.modifiers.new("thick", "SOLIDIFY").thickness = 0.004
    for p_ in o.data.polygons:
        p_.use_smooth = True


for c_ in ((333, 300, 333, 322), (333, 375, 333, 397), (390, 659, 412, 659), (459, 659, 483, 659),
           (527, 659, 549, 659), (596, 659, 619, 659), (690, 709, 713, 709), (758, 709, 781, 709)):
    curtain(*c_)

# recessed downlights and pendants (interior shots only)
K.STAGE[0] = "ceiling"
for dx, dy in ((430, 365), (410, 560), (690, 585), (640, 395), (680, 295), (785, 350), (870, 470), (600, 585), (520, 520), (760, 620)):
    p = P(dx, dy)
    for o in (K.cyl("downlight_trim", p.x, p.y, 0.055, H - 0.012, H - 0.002, M["white"], bevel=0.002),
              K.cyl("downlight", p.x, p.y, 0.038, H - 0.014, H - 0.011, M["downlight"], bevel=0.0),
              K.light("downlight_spot", "SPOT", (p.x, p.y, H - 0.03), 26, color=(1.0, 0.84, 0.64), size=0.04, spot=(110, 0.7))):
        for c in list(o.users_collection):
            c.objects.unlink(o)
        INTERIOR.objects.link(o)
for x, y in ((430, 358), (710, 588), (632, 425)):
    place("modern_ceiling_lamp_01", x, y, z=H - 0.75, height=0.5, coll=INTERIOR)
    p = P(x, y)
    o = K.light("pendant", "POINT", (p.x, p.y, H - 0.62), 30, color=(1.0, 0.8, 0.58), size=0.08)
    for c in list(o.users_collection):
        c.objects.unlink(o)
    INTERIOR.objects.link(o)

# the street outside: ground at street level, a road, low white buildings across it (adjoining neighbours are unknown)
K.STAGE[0] = "context"
street_mat = K.principled("street_ground", (0.62, 0.6, 0.56), rough=0.95)
road_mat = K.principled("road", (0.22, 0.22, 0.22), rough=0.9)
bld_mat = K.principled("buildings", (0.9, 0.87, 0.82), rough=0.9)
g0 = P(640, 500)
CONTEXT = [K.box("street_ground", g0.x - 120, g0.x + 120, g0.y - 120, g0.y + 120, -6.45, -6.4, street_mat, bevel=0.0)]
r0, r1 = P(0, 815), P(0, 1270)
CONTEXT.append(K.box("road", g0.x - 120, g0.x + 120, r1.y, r0.y, -6.4, -6.38, road_mat, bevel=0.0))
for i in range(-3, 4):
    bx = g0.x + i * 12.5
    by = P(0, 806).y - 19 - (i % 2) * 1.5
    h = 8 + ((i * 7 + 21) % 5) * 1.6
    CONTEXT.append(K.box("building", bx - 5.5, bx + 5.5, by - 7, by + 7, -6.4, -6.4 + h, bld_mat, bevel=0.0))

# shadow catcher for the dollhouse
gp = P(640, 490)
bpy.ops.mesh.primitive_plane_add(size=120, location=(gp.x, gp.y, -0.32))
ground = bpy.context.active_object
ground.is_shadow_catcher = True
print(f"built in {time.time() - t0:.1f} s, {len(bpy.data.objects)} objects")

# ---------------------------------------------------------------- light: sky HDRI + sun (north is the plan's bottom, rotated 10.6°)
world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
WN, WL = world.node_tree.nodes, world.node_tree.links
bg = WN["Background"]
env = WN.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(K.ASSETS["kloofendal_48d_partly_cloudy_puresky"])
WL.new(env.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 1.0
sun_d = bpy.data.lights.new("sun", "SUN")
sun_d.energy = 4.2
sun_d.angle = math.radians(1.2)
sun_d.color = (1.0, 0.9, 0.78)
sun = K.link(bpy.data.objects.new("sun", sun_d))
NORTH = Vector((4.7, -25.0)).normalized()          # plan north (sheet down) in Blender x, y
EAST = Vector((-NORTH.y, NORTH.x)) * -1


def aim_sun(az_deg, el_deg):
    az, el = math.radians(az_deg), math.radians(el_deg)
    h = math.cos(el)
    to_sun = Vector((h * (math.sin(az) * EAST.x + math.cos(az) * NORTH.x), h * (math.sin(az) * EAST.y + math.cos(az) * NORTH.y), math.sin(el)))
    sun.rotation_euler = (-to_sun).to_track_quat("-Z", "Y").to_euler()


# ---------------------------------------------------------------- cameras (the photo-tour viewpoints)
VIEWS = {   # plan camera, plan target, horizontal field of view, eye height, tilt (m)
    "entrance": ((805, 452), (600, 565), 92, 1.55, 0.1), "reception": ((705, 600), (628, 425), 92, 1.55, 0.1),
    "waiting": ((600, 615), (770, 650), 92, 1.55, 0.1), "tv": ((742, 640), (560, 470), 92, 1.55, 0.1),
    "office": ((528, 432), (355, 350), 92, 1.55, 0.1), "office_b": ((345, 420), (540, 300), 92, 1.55, 0.1),
    "bath": ((590, 300), (765, 302), 108, 1.6, 0.45), "exam": ((482, 505), (348, 585), 92, 1.55, 0.1),
    "exam_b": ((360, 470), (465, 660), 92, 1.55, 0.1), "balcony": ((548, 738), (280, 680), 92, 1.55, 0.1),
    "stairs": ((862, 480), (918, 330), 92, 1.55, 0.0),
}


def interior(v):
    (cx, cy), (tx, ty), hfov, eye, tilt = VIEWS[v]
    INTERIOR.hide_render = False
    ground.hide_render = True
    for o in CONTEXT:
        o.hide_render = False
    scene.render.film_transparent = False
    scene.view_settings.exposure = float(OPTS.get("exposure", {"bath": 1.5, "balcony": 0.3, "stairs": 1.4}.get(v, 1.9)))
    aim_sun(125, 22)                                  # morning sun from the south-east, through the office and balcony side
    a, b = P(cx, cy), P(tx, ty)
    lens = 18.0 / math.tan(math.radians(hfov) / 2)    # 36 mm sensor
    return K.camera("cam_" + v, (a.x, a.y, eye), (b.x, b.y, eye - tilt), lens)


def dollhouse():
    INTERIOR.hide_render = True
    ground.hide_render = False
    for o in CONTEXT:
        o.hide_render = True
    scene.render.film_transparent = True
    scene.view_settings.exposure = 0.0
    aim_sun(150, 50)
    tgt = Vector((P(640, 490).x, P(640, 490).y, 0.0))
    az, el, dist = math.radians(235), math.radians(52), 23.0
    loc = tgt + dist * Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
    return K.camera("cam_dollhouse", loc, tgt, 40)


if OPTS.get("blend"):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "iatreio.blend"))
for s in ([] if OPTS.get("film") else SHOTS):
    cam = dollhouse() if s == "dollhouse" else interior(s)
    cam.data.sensor_width = 36
    scene.camera = cam
    scene.render.filepath = os.path.join(OUT, f"render_{s}.png")
    t1 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"rendered {s} in {time.time() - t1:.1f} s -> {scene.render.filepath}")

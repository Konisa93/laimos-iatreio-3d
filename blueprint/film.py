"""Ιατρείο, the film: the architect's plan sheet, the walls rising from its lines, floors, doors, the spiral stair,
tiles and furniture landing in place, a drop inside under a closing ceiling, then a walk from the entrance past the
reception and through the office door to the desk.

Adapted from the blueprint skill's apartment film. Runs build.py in film mode, keys every part and the camera, renders.

  blender -b --factory-startup -P film.py -- --res 1920x1080 --samples 48 [--step 3] [--from 0 --to 21]
      [--stills 0,3,6] [--no-render]
"""
import json
import math
import os
import sys
import time

import bpy
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(HERE, "build.py")
if "--" not in sys.argv:
    sys.argv.append("--")
if "--film" not in sys.argv:
    sys.argv.append("--film")
G = {"__file__": BUILD, "__name__": "iatreio_build"}
exec(compile(open(BUILD, encoding="utf-8").read(), BUILD, "exec"), G)
scene, P, OPTS, H, M, K = G["scene"], G["P"], G["OPTS"], G["H"], G["M"], G["K"]
t_start = time.time()

FPS = 30
T_PLAN, T_TILT, T_ORBIT, T_DIVE, T_SETTLE, T_WALK_END, T_END = 1.6, 6.5, 10.0, 13.0, 13.4, 24.6, 26.0
NF = int(round(T_END * FPS))
OUTDIR = os.path.join(HERE, str(OPTS.get("out", os.path.join("out", "film"))))
os.makedirs(OUTDIR, exist_ok=True)


def F(t):
    return 1 + int(round(t * FPS))


def T(f):
    return (f - 1) / FPS


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smoother(x):
    x = clamp(x)
    return x * x * x * (x * (6 * x - 15) + 10)


def bez(p0, p1, p2, p3, u):
    v = 1 - u
    return p0 * v ** 3 + p1 * 3 * v * v * u + p2 * 3 * v * u * u + p3 * u ** 3


def V3(x, y, z):
    p = P(x, y)
    return Vector((p.x, p.y, z))


def hermite(keys, t):
    ts = [k[0] for k in keys]
    vs = [k[1] for k in keys]
    if t <= ts[0]:
        return vs[0]
    if t >= ts[-1]:
        return vs[-1]
    i = max(j for j in range(len(ts) - 1) if ts[j] <= t)
    m = [0.0 if j in (0, len(ts) - 1) else (vs[j + 1] - vs[j - 1]) / (ts[j + 1] - ts[j - 1]) for j in range(len(ts))]
    h = ts[i + 1] - ts[i]
    s = (t - ts[i]) / h
    h00, h10, h01, h11 = 2 * s ** 3 - 3 * s ** 2 + 1, s ** 3 - 2 * s ** 2 + s, -2 * s ** 3 + 3 * s ** 2, s ** 3 - s ** 2
    return h00 * vs[i] + h10 * h * m[i] + h01 * vs[i + 1] + h11 * h * m[i + 1]


def look(loc, tgt, roll=0.0):
    f = (tgt - loc).normalized()
    hz = Vector((f.x, f.y, 0))
    up = Vector((0, 0, 1)) + (hz.normalized() * 0.05 if hz.length > 1e-6 else Vector((0, 0.05, 0)))
    r = f.cross(up).normalized()
    u = r.cross(f).normalized()
    q = Matrix((r, u, -f)).transposed().to_quaternion()
    if roll:
        q = q @ Quaternion((0, 0, 1), roll)
    return q


# ---------------------------------------------------------------- the camera
# top-down on the sheet, then a slow tilt round to the street side (south-west, the balconies)
CX, CY = 655.0, 480.0
ORBIT = {
    "el": [(0, 90.0), (T_PLAN, 90.0), (T_TILT, 58.0), (T_ORBIT, 50.0)],
    "az": [(0, 270.0), (T_PLAN, 270.0), (T_TILT, 252.0), (T_ORBIT, 236.0)],
    "dist": [(0, 21.0), (T_PLAN, 20.0), (T_TILT, 23.5), (T_ORBIT, 22.5)],
    "lens": [(0, 40.0), (T_PLAN, 40.0), (T_TILT, 40.0), (T_ORBIT, 42.0)],
}


def orbit(t):
    el = math.radians(min(hermite(ORBIT["el"], t), 89.99))
    az = math.radians(hermite(ORBIT["az"], t))
    tgt = V3(CX, CY, 0.0)
    off = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el))) * hermite(ORBIT["dist"], t)
    return tgt + off, tgt, hermite(ORBIT["lens"], t)


EYE = 1.6
LAND = V3(800, 455, EYE)                      # inside the entrance, by the lobby opening
D_P0, D_T0, _ = orbit(T_ORBIT)
D_P1, D_P2 = V3(760, 700, 12.0), V3(795, 470, 3.6)
D_T1, D_T2, D_T3 = V3(700, 520, 0.0), V3(700, 540, 0.8), V3(700, 520, 1.3)

# entrance → past the reception counter → the hall → through the office door → past the desk → through the
# opening between the wardrobe and the tall cabinet into the bathroom (as drawn on the plan)
WALK = [(800, 455), (722, 470), (642, 478), (566, 478), (532, 456), (530, 420), (544, 376), (560, 337), (584, 314),
        (606, 306), (618, 304)]
END_LOOK = V3(765, 296, 1.15)                 # the walk-in shower at the far end, WC left, vanity right
BATH_LOOK = V3(700, 300, 0.0)
GLANCES = [((690, 476), 40, 1.0), ((534, 398), 55, 0.85)]   # the waiting room, then the desk (plan point, degrees left, width m)


def catmull(pts, n=24):
    P_ = [Vector(p) for p in pts]
    P_ = [P_[0] * 2 - P_[1]] + P_ + [P_[-1] * 2 - P_[-2]]
    out = []
    for i in range(1, len(P_) - 2):
        p0, p1, p2, p3 = P_[i - 1], P_[i], P_[i + 1], P_[i + 2]
        t0 = 0.0
        t1 = t0 + max((p1 - p0).length ** 0.5, 1e-4)
        t2 = t1 + max((p2 - p1).length ** 0.5, 1e-4)
        t3 = t2 + max((p3 - p2).length ** 0.5, 1e-4)
        for k in range(n):
            t = t1 + (t2 - t1) * k / n
            a1 = p0 * ((t1 - t) / (t1 - t0)) + p1 * ((t - t0) / (t1 - t0))
            a2 = p1 * ((t2 - t) / (t2 - t1)) + p2 * ((t - t1) / (t2 - t1))
            a3 = p2 * ((t3 - t) / (t3 - t2)) + p3 * ((t - t2) / (t3 - t2))
            b1 = a1 * ((t2 - t) / (t2 - t0)) + a2 * ((t - t0) / (t2 - t0))
            b2 = a2 * ((t3 - t) / (t3 - t1)) + a3 * ((t - t1) / (t3 - t1))
            out.append(b1 * ((t2 - t) / (t2 - t1)) + b2 * ((t - t1) / (t2 - t1)))
    out.append(P_[-2])
    return out


PATH = [V3(p.x, p.y, EYE) for p in catmull(WALK)]
CUM = [0.0]
for a_, b_ in zip(PATH, PATH[1:]):
    CUM.append(CUM[-1] + (b_ - a_).length)
L_WALK = CUM[-1]


def at_s(s):
    s = clamp(s, 0, L_WALK)
    i = next((k for k in range(len(CUM) - 1) if CUM[k + 1] >= s), len(CUM) - 2)
    seg = CUM[i + 1] - CUM[i]
    return PATH[i].lerp(PATH[i + 1], (s - CUM[i]) / seg if seg > 0 else 0)


def prof(x, a=0.16, b=0.26):
    x = clamp(x)
    vmax = 1 / (1 - a / 2 - b / 2)
    if x < a:
        return vmax * x * x / (2 * a), x / a
    if x < 1 - b:
        return vmax * (a / 2 + (x - a)), 1.0
    y = 1 - x
    return 1 - vmax * y * y / (2 * b), y / b


STEP = 0.62
S_AT = [min(range(len(PATH)), key=lambda k: (PATH[k] - V3(x, y, EYE)).length) for (x, y), _, _ in GLANCES]
S_AT = [CUM[k] for k in S_AT]
LENS_IN = 18.0


def cam_at(t):
    if t <= T_ORBIT:
        loc, tgt, lens = orbit(t)
        return loc, look(loc, tgt), lens, 0.0
    if t <= T_DIVE:
        u = smoother((t - T_ORBIT) / (T_DIVE - T_ORBIT))
        loc = bez(D_P0, D_P1, D_P2, LAND, u)
        tgt = bez(D_T0, D_T1, D_T2, D_T3, u)
        lens = 42 + (LENS_IN - 42) * smoother(u * 1.15 - 0.1)
        return loc, look(loc, tgt), lens, 0.0
    if t <= T_SETTLE:
        return LAND, look(LAND, D_T3), LENS_IN, 0.0
    x = (t - T_SETTLE) / (T_WALK_END - T_SETTLE)
    frac, sp = prof(x)
    s = frac * L_WALK
    pos = at_s(s)
    ahead = at_s(s + 1.2) if s + 1.2 <= L_WALK else at_s(L_WALK) + (at_s(L_WALK) - at_s(L_WALK - 0.3)).normalized() * (s + 1.2 - L_WALK)
    d = ahead - pos
    d.z = 0
    d = d.normalized()
    tw = t - T_SETTLE
    # looks left on the way: into the waiting room past the counter, then at the desk in the office
    yaw = sum(math.radians(deg) * math.exp(-((s - S_AT[i]) / w) ** 2) for i, (_, deg, w) in enumerate(GLANCES))
    d = Matrix.Rotation(yaw, 3, "Z") @ d
    # after the desk, look through the opening into the bathroom instead of at the wardrobe ahead
    to_bath = BATH_LOOK - pos
    to_bath.z = 0
    d = d.lerp(to_bath.normalized(), smoother((s - S_AT[1] - 0.1) / 0.9)).normalized()
    d0 = D_T3 - LAND
    d0.z = 0
    d = d0.normalized().lerp(d, smoother(tw / 0.9)).normalized()
    # in the bathroom, settle on the shower wall
    k1 = smoother((t - (T_WALK_END - 1.6)) / 2.4)
    yaw_f = math.atan2(d.y, d.x)
    e = END_LOOK - pos
    yaw_e = math.atan2(e.y, e.x)
    while yaw_e < yaw_f - math.pi:
        yaw_e += 2 * math.pi
    while yaw_e > yaw_f + math.pi:
        yaw_e -= 2 * math.pi
    yw = yaw_f + (yaw_e - yaw_f) * k1
    pitch = -0.08 + ((END_LOOK.z - pos.z) / max(0.1, Vector((e.x, e.y)).length) + 0.08) * k1
    d = Vector((math.cos(yw), math.sin(yw), 0))
    tgt = pos + Vector((d.x, d.y, pitch)) * 3.0
    ph = s / STEP
    r = d.cross(Vector((0, 0, 1))).normalized()
    pos = pos + Vector((0, 0, 0.011 * math.sin(2 * math.pi * ph) * sp)) + r * (0.007 * math.sin(math.pi * ph) * sp)
    roll = math.radians(0.35) * math.sin(math.pi * ph) * sp
    lens = LENS_IN - 1.0 * smoother((s - (L_WALK - 1.6)) / 1.6)       # a little wider in the small bathroom
    return pos, look(pos, tgt, roll), lens, s


cd = bpy.data.cameras.new("film_cam")
cd.sensor_width = 36
cd.clip_start = 0.04
cd.clip_end = 400
cam = bpy.data.objects.new("film_cam", cd)
scene.collection.objects.link(cam)
cam.rotation_mode = "QUATERNION"
scene.camera = cam
CAM = [cam_at(T(f)) for f in range(1, NF + 1)]
prev = None
for f, (loc, q, lens, _) in zip(range(1, NF + 1), CAM):
    if prev is not None and prev.dot(q) < 0:
        q = -q
    prev = q
    cam.location = loc
    cam.rotation_quaternion = q
    cd.lens = lens
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_quaternion", frame=f)
    cd.keyframe_insert("lens", frame=f)
cam_z = [c[0].z for c in CAM]
f_inside = next(f for f in range(1, NF + 1) if T(f) > T_ORBIT and cam_z[f - 1] < 2.6)
print(f"walk {L_WALK:.1f} m in {T_WALK_END - T_SETTLE:.1f} s, inside at {T(f_inside):.2f} s")

# ---------------------------------------------------------------- the plan sheet as the ground, at its real size
bpy.data.objects.remove(G["ground"], do_unlink=True)
img = bpy.data.images.load(os.path.join(HERE, "out", "plan_sheet.png"))
pm, N, L, b = K.new_mat("plan_sheet")
tex = N.new("ShaderNodeTexImage")
tex.image = img
tex.interpolation = "Cubic"
L.new(K.mix_rgb(N, L, 1.0, tex.outputs["Color"], (0.8, 0.79, 0.77, 1), "MULTIPLY"), b.inputs["Base Color"])
K.inp(b, "Roughness", 0.85)
a0, a1 = P(0, 0), P(1684, 1191)
Z_SHEET = -0.295
bm_v = [(a0.x, a1.y), (a1.x, a1.y), (a1.x, a0.y), (a0.x, a0.y)]
me = bpy.data.meshes.new("plan_sheet")
me.from_pydata([(x, y, Z_SHEET) for x, y in bm_v], [], [(0, 1, 2, 3)])
uv = me.uv_layers.new()
for li, (u_, v_) in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
    uv.data[li].uv = (u_, v_)
me.materials.append(pm)
sheet = bpy.data.objects.new("plan_sheet", me)
scene.collection.objects.link(sheet)
paper = K.principled("paper", (0.74, 0.73, 0.71), rough=0.9)
c0 = P(CX, CY)
table = K.box("table_surface", c0.x - 150, c0.x + 150, c0.y - 150, c0.y + 150, Z_SHEET - 0.02, Z_SHEET - 0.005, paper, bevel=0.0)
GROUND_OBJS = [sheet, table]

# ---------------------------------------------------------------- the build
bpy.context.view_layer.update()
INTERIOR = G["INTERIOR"]
interior_objs = set(INTERIOR.objects)
CONTEXT = set(G["CONTEXT"])
WAVES = {"walls": (1.5, 4.3), "floor": (4.0, 4.7), "balcony": (4.2, 5.2), "doors": (4.6, 5.4), "stair": (4.6, 6.2),
         "builtin": (5.0, 6.0), "ceiling": (5.6, 6.2), "furniture": (5.8, 8.6), "decor": (8.2, 9.2)}
RISE = {"walls", "floor", "balcony", "doors", "stair", "builtin", "ceiling"}
groups = {}
for o, st in K.PARTS:
    if o.type in ("LIGHT", "CAMERA") or o in interior_objs or o in CONTEXT or o in GROUND_OBJS or st not in WAVES:
        continue
    if o.name not in bpy.data.objects:
        continue
    groups.setdefault(st, []).append(o)


def world_box(o):
    cs = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return Vector((min(c.x for c in cs), min(c.y for c in cs), min(c.z for c in cs))), Vector((max(c.x for c in cs), max(c.y for c in cs), max(c.z for c in cs)))


def back(u, s=1.2):
    return 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2


events = []
t_key = time.time()
n_keyed = 0
for st, objs in groups.items():
    a, b_ = WAVES[st]
    if st == "stair":
        objs = sorted(objs, key=lambda o: world_box(o)[0].z)       # tread by tread up the spiral
    else:
        objs = sorted(objs, key=lambda o: world_box(o)[0].x + world_box(o)[0].y * 0.35)
    n = len(objs)
    for i, o in enumerate(objs):
        ts = a + (b_ - a) * (i / max(1, n - 1)) * 0.82
        dur = 0.75 if st in RISE else 0.85
        mn, mx = world_box(o)
        rest_l, rest_s = o.location.copy(), o.scale.copy()
        flat = abs(o.rotation_euler.x) < 1e-4 and abs(o.rotation_euler.y) < 1e-4 and o.type == "MESH"
        if o.type == "EMPTY" and "base" in o:
            c = Vector(o["base"])
        else:
            c = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
        rise = st in RISE and flat
        f0, f1 = F(ts), F(ts + dur)
        o.scale = (0, 0, 0)
        o.keyframe_insert("scale", frame=max(1, f0 - 1))
        o.keyframe_insert("location", frame=max(1, f0 - 1))
        for f in range(f0, f1 + 1):
            u = clamp((T(f) - ts) / dur)
            if rise:
                k = smoother(u)
                zb = mn.z
                o.scale = (rest_s.x, rest_s.y, rest_s.z * max(k, 1e-4))
                o.location = (rest_l.x, rest_l.y, zb + max(k, 1e-4) * (rest_l.z - zb))
            else:
                e = back(u)
                k = 0.35 + 0.65 * clamp(e, 0, 1.2)
                drop = (1 - smoother(u)) * 2.4
                o.scale = rest_s * k
                o.location = c + (rest_l - c) * k + Vector((0, 0, drop))
            o.keyframe_insert("scale", frame=f)
            o.keyframe_insert("location", frame=f)
        o.location, o.scale = rest_l, rest_s
        n_keyed += 1
        events.append({"t": round(ts + dur, 3), "stage": st, "name": o.name.split(".")[0]})
print(f"keyed {n_keyed} parts in {time.time() - t_key:.1f} s")

# ---------------------------------------------------------------- the ceiling closes over the camera as it drops in
rig = bpy.data.objects.new("ceiling_rig", None)
scene.collection.objects.link(rig)
for o in list(INTERIOR.objects):
    if o.parent is None:
        o.parent = rig
        o.matrix_parent_inverse = Matrix()
for f in range(1, NF + 1):
    t = T(f)
    z = cam_z[f - 1]
    show = t > T_ORBIT and z < 7.5
    rig.location = (0, 0, max(0.0, z - H + 0.45) if show else 40.0)
    rig.keyframe_insert("location", frame=f)
f_ceil = next(f for f in range(1, NF + 1) if T(f) > T_ORBIT and cam_z[f - 1] < 7.5)
for o in INTERIOR.objects:
    o.hide_render = True
    o.keyframe_insert("hide_render", frame=1)
    o.hide_render = False
    o.keyframe_insert("hide_render", frame=f_ceil)
for o in CONTEXT:
    o.hide_render = True
    o.keyframe_insert("hide_render", frame=1)
    o.hide_render = False
    o.keyframe_insert("hide_render", frame=f_inside)
for o in GROUND_OBJS:
    o.hide_render = False
    o.keyframe_insert("hide_render", frame=1)
    o.hide_render = True
    o.keyframe_insert("hide_render", frame=f_inside)

# ---------------------------------------------------------------- light: the high plan-table sun to the low morning sun inside
aim_sun, sun = G["aim_sun"], G["sun"]
for f in range(1, NF + 1):
    t = T(f)
    k = smoother((6.5 - cam_z[f - 1]) / 4.5) if t > T_ORBIT else 0.0
    aim_sun(150 - 25 * k, 50 - 28 * k)
    sun.keyframe_insert("rotation_euler", frame=f)
    in_bath = smoother((CAM[f - 1][0].x - P(582, 0).x) / 0.8) if t > T_SETTLE else 0.0
    scene.view_settings.exposure = 1.9 * k - 1.15 * in_bath
    scene.view_settings.keyframe_insert("exposure", frame=f)

TL = {"duration": T_END, "fps": FPS, "T": {"plan": T_PLAN, "tilt": T_TILT, "orbit": T_ORBIT, "dive": T_DIVE, "settle": T_SETTLE,
                                          "walk_end": T_WALK_END, "inside": round(T(f_inside), 3)},
      "parts": sorted(events, key=lambda e: e["t"])}
json.dump(TL, open(os.path.join(HERE, "timeline.json"), "w"), indent=0)

# ---------------------------------------------------------------- render
scene.render.fps = FPS
scene.frame_start = F(float(OPTS["from"])) if "from" in OPTS else 1
scene.frame_end = min(NF, F(float(OPTS["to"]))) if "to" in OPTS else NF
scene.frame_step = int(OPTS.get("step", 1))
scene.render.use_motion_blur = False
scene.render.use_persistent_data = not OPTS.get("no-persist")
scene.render.film_transparent = False
scene.render.use_overwrite = False
scene.render.use_placeholder = True
scene.render.filepath = os.path.join(OUTDIR, "f_")
scene.render.image_settings.file_format = "PNG"
print(f"set up in {time.time() - t_start:.1f} s; {NF} frames, rendering {scene.frame_start}-{scene.frame_end} step {scene.frame_step}")
if OPTS.get("stills"):
    for tt in str(OPTS["stills"]).split(","):
        scene.frame_set(F(float(tt)))
        scene.render.filepath = os.path.join(OUTDIR, f"still_{float(tt):05.2f}.png")
        bpy.ops.render.render(write_still=True)
    print(f"stills in {time.time() - t_start:.1f} s")
elif not OPTS.get("no-render"):
    bpy.ops.render.render(animation=True)
    print(f"rendered in {time.time() - t_start:.1f} s")

"""CC0 Poly Haven assets for the clinic scene, into ~/.blueprint/polyhaven/<id>/ (skips what is there).
Merges into assets.json instead of replacing it, so the skill's other houses keep their entries.
Run: python fetch_assets.py
"""
import json
import os
import urllib.request

ROOT = os.environ.get("BLUEPRINT_ASSETS", os.path.join(os.path.expanduser("~"), ".blueprint", "polyhaven"))
UA = {"User-Agent": "blueprint-iatreio-fetch"}
MODELS = ["potted_plant_01", "potted_plant_02", "potted_plant_04", "ceramic_vase_01", "ceramic_vase_03",
          "modern_ceiling_lamp_01", "modern_wooden_cabinet", "decorative_book_set_01"]
TEXTURES = ["white_oak_veneer", "oak_veneer_01", "white_plaster_02", "marble_01", "wool_boucle", "rough_linen",
            "fabric_leather_01", "large_floor_tiles_02",
            "laminate_floor_02", "wood_floor", "laminate_floor_03", "plank_flooring_04"]
HDRI = ["kloofendal_48d_partly_cloudy_puresky"]


def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180).read()
    open(path, "wb").write(data)


def files(i):
    return json.loads(urllib.request.urlopen(urllib.request.Request(f"https://api.polyhaven.com/files/{i}", headers=UA), timeout=60).read())


path = os.path.join(ROOT, "assets.json")
meta = json.load(open(path)) if os.path.exists(path) else {}
for i in MODELS:
    f = files(i).get("gltf", {}).get("2k", {}).get("gltf")
    if not f:
        print("model", i, "has no glTF, skipped")
        continue
    d = os.path.join(ROOT, i)
    get(f["url"], os.path.join(d, os.path.basename(f["url"])))
    for rel, inc in f.get("include", {}).items():
        get(inc["url"], os.path.join(d, rel))
    meta[i] = os.path.join(d, os.path.basename(f["url"]))
    print("model", i)
for i in TEXTURES:
    f = files(i)
    d = os.path.join(ROOT, i)
    out = {}
    for key, name in [("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough")]:
        if key in f:
            p = os.path.join(d, f"{name}.jpg")
            get(f[key]["2k"]["jpg"]["url"], p)
            out[name] = p
    info = json.loads(urllib.request.urlopen(urllib.request.Request(f"https://api.polyhaven.com/info/{i}", headers=UA), timeout=60).read())
    out["dims_mm"] = info.get("dimensions")
    meta[i] = out
    print("texture", i, out.get("dims_mm"))
for i in HDRI:
    u = files(i)["hdri"]["2k"]["hdr"]["url"]
    p = os.path.join(ROOT, i, os.path.basename(u))
    get(u, p)
    meta[i] = p
    print("hdri", i)
json.dump(meta, open(path, "w"), indent=1)
print("assets.json:", len(meta), "entries")
